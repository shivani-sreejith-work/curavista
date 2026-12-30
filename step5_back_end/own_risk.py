# A hospital's own patients: learn from the ones whose outcome is known, then score the ones who are still in care
import io
import re
import lightgbm as lgb
import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import cross_val_score, train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

FINISHED, EACH = 200, 40  # the fewest past patients, and the fewest who left and who stayed
PRIVATE = r"name|mail|phone|address|birth|dob|ssn|social|passport|insurance_?(no|id)|zip|post_?code"
UNFAIR = r"race|ethnic|religion|nationality"  # these must not decide who gets a call
YES, NO = {"1", "1.0", "yes", "true", "y"}, {"0", "0.0", "no", "false", "n"}


def read(text, patient, left):
    table = pd.read_csv(io.StringIO(text), dtype=str, nrows=20_001)
    if patient not in table or left not in table or patient == left:
        raise ValueError("Please choose a patient column and a column that says who left")
    if len(table) > 20_000 or len(table.columns) > 60:
        raise ValueError("This file is too big. Use up to 20,000 patients and 60 columns")
    private = [c for c in table if c != left and re.search(PRIVATE, c, re.I)]
    if private:
        raise ValueError(f"Please remove columns with personal details first: {', '.join(private[:5])}")
    if table[patient].isna().any() or table[patient].duplicated().any() or table[patient].str.len().max() > 40:
        raise ValueError("Every patient needs one row with their own short number")
    return table


def clues_of(table, skip):
    """Every number column, and every text column with up to 12 different words. The rest can't help."""
    found = {}
    for column in table.columns.drop([c for c in table if c in skip or re.search(UNFAIR, c, re.I)]):
        numbers = pd.to_numeric(table[column], errors="coerce")
        if numbers.notna().sum() >= 0.9 * table[column].notna().sum() > 0 and numbers.nunique() > 1:
            found[column] = numbers.fillna(numbers.median()).to_frame(column)
        elif 2 <= table[column].nunique() <= 12:
            found[column] = pd.get_dummies(table[column].fillna("unknown"), prefix=column).astype(float)
    return found


def learn(text, patient, left):
    """Gives (what happened, the scored patients). The list is empty if the file can't support honest scores."""
    table = read(text, patient, left)
    answer = table[left].str.strip().str.lower().map(lambda v: 1 if v in YES else 0 if v in NO else np.nan)
    known, open_ = answer.notna(), table[left].isna()
    clues = clues_of(table, [patient, left])
    facts = {"finished": int(known.sum()), "left": int(answer.sum()), "current": int(open_.sum()), "clues": list(clues)}
    if known.sum() < FINISHED or min(answer.sum(), (answer == 0).sum()) < EACH:
        return facts | {"problem": f"Too few past patients to learn from. It needs {FINISHED} with a known outcome, and at least {EACH} who left and {EACH} who stayed."}, []
    if not clues or not open_.any():
        return facts | {"problem": "There is nobody to score. Leave the outcome empty for patients who are still in care." if clues else "No useful columns found."}, []
    x = pd.concat(clues.values(), axis=1)
    x.columns = [re.sub(r"\W", "_", c) + f"_{i}" for i, c in enumerate(x.columns)]
    groups, at = {}, 0
    for column, part in clues.items():
        groups[column], at = list(x.columns[at:at + part.shape[1]]), at + part.shape[1]

    # Two models compete on three quarters of the past patients. The last quarter checks the winner
    train_x, test_x, train_y, test_y = train_test_split(x[known], answer[known].astype(int), test_size=0.25, stratify=answer[known], random_state=0)
    models = {"Logistic regression": make_pipeline(StandardScaler(), LogisticRegression(alpha=3, max_iter=1000)),
              "LightGBM": lgb.LGBMClassifier(n_estimators=80, learning_rate=0.05, num_leaves=7, min_child_samples=20, verbose=-1, n_jobs=2)}
    best = max(models, key=lambda m: cross_val_score(models[m], train_x, train_y, cv=5, scoring="roc_auc").mean())
    model = models[best].fit(train_x, train_y)
    guess, truth = model.predict_proba(test_x)[:, 1], test_y.to_numpy()
    right, random = roc_auc_score(truth, guess), np.random.default_rng(0)
    draws = [random.integers(0, len(truth), len(truth)) for _ in range(500)]
    lowest = np.quantile([roc_auc_score(truth[d], guess[d]) for d in draws if 0 < truth[d].sum() < len(d)], 0.05)
    facts |= {"model": best, "right": round(right * 100), "checked": len(truth)}
    if right > 0.97:
        return facts | {"problem": "This looks too good to be true. A column may only be known after a patient left. Remove it and try again."}, []
    if lowest <= 0.5:
        return facts | {"problem": "We found no pattern that holds for new patients, so we don’t show scores. More past patients may help."}, []

    model.fit(x[known], answer[known].astype(int))
    now, average = x[open_], x[known].mean()
    risk = model.predict_proba(now)[:, 1] * 100
    points = pd.DataFrame({c: risk - model.predict_proba(now.assign(**average[columns]))[:, 1] * 100 for c, columns in groups.items()})
    limit = np.quantile(risk, 0.8)
    people = []
    for n, (i, row) in enumerate(table[open_].iterrows()):
        said = {c: f"{c.replace('_', ' ').capitalize()}: {'unknown' if pd.isna(row[c]) else row[c][:40]}" for c in clues}
        why = points.iloc[n].sort_values(key=lambda p: -p.abs())
        people.append({"patient_id": row[patient], "risk": float(risk[n]), "level": "high" if risk[n] >= limit else "normal",
                       "reasons": [{"reason": said[c], "points": round(float(p), 1)} for c, p in why.head(6).items()]})
    return facts, people
