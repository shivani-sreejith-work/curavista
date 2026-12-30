# Match each patient to the best advocate who still has room (synthetic people)
import os
import numpy as np
import pandas as pd
from scipy.optimize import linear_sum_assignment
from sqlalchemy import create_engine

engine = create_engine(os.getenv("DATABASE_URL", "postgresql+psycopg2://careplan:careplan@localhost:5433/careplan"))
advocates = pd.read_sql("select * from clean.advocates order by advocate_id", engine)
patients = pd.read_sql("""select p.patient_id, p.condition, p.language, p.state, r.risk, r.level
                          from patient_summary p join patient_risk r on p.patient_id = r.patient_id
                          order by p.patient_id""", engine)

# %% 1. Score every patient with every advocate, out of 100
def same(column, advocate_column):
    return patients[column].to_numpy()[:, None] == advocates[advocate_column].to_numpy()

language, specialty, state = same("language", "language"), same("condition", "specialty"), same("state", "state")
rating = (advocates["rating"].to_numpy() - 3) / 2  # ratings run from 3 to 5
score = 40 * language + 35 * specialty + 15 * state + 10 * rating

# %% 2. Rank: the top 3 advocates for each patient
order = np.argsort(-score, axis=1)[:, :3]
top3 = pd.DataFrame({
    "patient_id": patients["patient_id"].repeat(3).to_numpy(),
    "rank": np.tile([1, 2, 3], len(patients)),
    "advocate_id": advocates["advocate_id"].to_numpy()[order].ravel(),
    "score": np.take_along_axis(score, order, axis=1).ravel().round(1),
})
top3.to_sql("top_advocates", engine, if_exists="replace", index=False)

# %% 3. First come, first served: each patient takes the best advocate with room left
free = (advocates["max_patients"] * 0.35).astype(int).to_numpy()  # we assume advocates are 65% full already
room, simple = free.copy(), []
for row in score:
    pick = np.where(room > 0, row, -1).argmax()
    simple.append(pick)
    room[pick] -= 1

# %% 4. Best overall plan (Hungarian method): high-risk patients count double
seats = np.repeat(np.arange(len(advocates)), free)  # one entry for every free place
weight = np.where(patients["level"] == "high", 2, 1)[:, None]
_, chosen = linear_sum_assignment(score[:, seats] * weight, maximize=True)
best = seats[chosen]

# %% 5. Compare the two plans, and save the better one
rows, high = np.arange(len(patients)), patients["level"] == "high"
print(f"{len(patients)} patients, {free.sum()} free places")
for name, plan in {"First come, first served": simple, "Best overall plan": best}.items():
    fit, speaks = score[rows, plan], language[rows, plan]
    print(f"{name}: average fit {fit.mean():.0f}/100, high-risk fit {fit[high].mean():.0f}/100, "
          f"same language {speaks.mean():.0%}")

patients["advocate_id"] = advocates["advocate_id"].to_numpy()[best]
patients["fit"] = score[rows, best].round(1)
patients[["patient_id", "advocate_id", "fit"]].to_sql("matches", engine, if_exists="replace", index=False)
show = patients.merge(advocates, on="advocate_id", suffixes=("", "_advocate")).sort_values("risk", ascending=False)
print("\nHighest-risk patients and their advocates")
print(show[["patient_id", "risk", "condition", "language", "advocate_id", "specialty", "language_advocate", "fit"]]
      .head(5).to_string(index=False))
