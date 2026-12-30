# Which patients may drop out of care, and why? (synthetic patients, not real people)
import os
import pandas as pd
import shap
from lightgbm import LGBMClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import cross_val_score, train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sqlalchemy import create_engine

engine = create_engine(os.getenv("DATABASE_URL", "postgresql+psycopg2://careplan:careplan@localhost:5433/careplan"))
patients = pd.read_sql("select * from patient_summary order by patient_id", engine).set_index("patient_id")

# %% 1. Choose the clues. Language and state are left out, so nobody is scored on them
clues = ["wait_days", "past_visits", "got_reminder", "matching_advocates", "age", "condition"]
x = pd.get_dummies(patients[clues], columns=["condition"], prefix="", prefix_sep="", dtype=int)
y = patients["dropped_out"]
x_train, x_new, y_train, y_new = train_test_split(x, y, test_size=0.25, stratify=y, random_state=42)

# %% 2. Compare two models, using only the training patients
models = {
    "logistic_regression": LogisticRegression(),
    "lightgbm": LGBMClassifier(n_estimators=100, learning_rate=0.05, num_leaves=7, n_jobs=1, verbose=-1),
}
models = {name: make_pipeline(StandardScaler().set_output(transform="pandas"), m) for name, m in models.items()}
scores = {name: cross_val_score(m, x_train, y_train, cv=5, scoring="roc_auc").mean() for name, m in models.items()}
winner = max(scores, key=scores.get)
print("Score (0.5 is a coin flip, 1 is perfect):", {name: round(float(s), 2) for name, s in scores.items()})
print("Winner:", winner)

# %% 3. Check the winner on 750 patients it has never seen
model = models[winner].fit(x_train, y_train)
risk = pd.Series(model.predict_proba(x_new)[:, 1] * 100, index=x_new.index)
high = risk >= risk.quantile(0.8)  # the riskiest 1 in 5
print("Score on new patients:", round(roc_auc_score(y_new, risk), 2))
print(f"Really dropped out: {y_new[high].mean():.0%} of the high-risk group, {y_new.mean():.0%} of everyone")

# %% 4. Ask SHAP how much each clue pushed each patient's risk up or down
scale, final = model[0], model[-1]
background = shap.maskers.Independent(scale.transform(x_train), max_samples=len(x_train))
pushes = pd.DataFrame(shap.Explainer(final, background)(scale.transform(x_new)).values, x_new.index, x_new.columns)
print("\nWhich clues matter most? (average push)")
print(pushes.abs().mean().sort_values(ascending=False).head(4).round(2).to_string())

# %% 5. Write each patient's main reason in plain English, and save
words = {"wait_days": "waited {} days", "past_visits": "past visits: {}", "got_reminder": "no reminder sent",
         "matching_advocates": "matching advocates: {}", "age": "age {}"}
reason = [words.get(clue, clue).format(x_new.at[i, clue]) for i, clue in pushes.idxmax(axis=1).items()]
result = pd.DataFrame({"risk": risk.round(1), "level": high.map({True: "high", False: "normal"}), "main_reason": reason})
result.to_sql("patient_risk", engine, if_exists="replace")
print("\nWho needs a call first?")
print(result.sort_values("risk", ascending=False).head(5).to_string())
