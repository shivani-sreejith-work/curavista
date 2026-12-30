# %% Make synthetic patients, advocates and notes (no real people)
import pandas as pd
import numpy as np

rng = np.random.default_rng(42)  # the same seed gives the same data every time
conditions = ["Diabetes", "Heart disease", "Cancer", "Asthma", "Kidney disease"]
languages = ["English", "Spanish", "Hindi"]
states = ["CA", "TX", "FL", "NY", "IL"]

# %% 1. Advocates: the people who help patients
n = 60
advocates = pd.DataFrame({
    "advocate_id": range(1, n + 1),
    "specialty": rng.choice(conditions, n),
    "language": rng.choice(languages, n, p=[0.6, 0.3, 0.1]),
    "state": rng.choice(states, n),
    "max_patients": rng.integers(20, 60, n),
    "rating": rng.uniform(3, 5, n).round(1),
})

# %% 2. Patients
n = 3000
patients = pd.DataFrame({
    "patient_id": range(1, n + 1),
    "age": rng.normal(62, 15, n).clip(18, 95).astype(int),
    "condition": rng.choice(conditions, n),
    "language": rng.choice(languages, n, p=[0.7, 0.25, 0.05]),
    "state": rng.choice(states, n),
    "past_visits": rng.poisson(2, n),
    "wait_days": rng.exponential(10, n).round().astype(int),
    "got_reminder": rng.integers(0, 2, n),  # a coin flip, for the A/B test later
})

# %% 3. Drop-off: long waits raise the chance, reminders lower it
score = -1.5 + 0.06 * patients["wait_days"] - 0.15 * patients["past_visits"] - 0.5 * patients["got_reminder"]
chance = 1 / (1 + np.exp(-score))
patients["dropped_out"] = (rng.random(n) < chance).astype(int)

# %% 4. One short note per patient, for the notes search later
issues = ["needs help booking a specialist", "has a question about a hospital bill",
          "is worried about medicine side effects", "needs transport to the clinic"]
notes = patients[["patient_id"]].copy()
notes["note"] = patients["condition"] + " patient, waited " + patients["wait_days"].astype(str) \
    + " days, " + rng.choice(issues, n) + "."

# %% 5. Save
for name, table in {"advocates": advocates, "patients": patients, "notes": notes}.items():
    table.to_csv(f"data/clean/{name}.csv", index=False)
    print(name, table.shape)
print("Drop-off rate by reminder:", patients.groupby("got_reminder")["dropped_out"].mean().round(2).to_dict())
