# Makes the example patient list that a care team can try. Every patient in it is made up
import numpy as np
import pandas as pd

random = np.random.default_rng(7)
n = 720
people = pd.DataFrame({"patient": [f"P{i:04}" for i in range(1, n + 1)], "wait_days": random.gamma(2.2, 11, n).round().astype(int),
                       "visits": random.poisson(3, n), "missed_visits": random.poisson(0.7, n), "lives_alone": random.choice(["yes", "no"], n, p=[0.35, 0.65]),
                       "condition": random.choice(["Asthma", "Diabetes", "Heart disease", "Kidney disease"], n), "age": random.integers(19, 92, n)})
score = -2.3 + 0.032 * people.wait_days + 0.75 * people.missed_visits - 0.16 * people.visits + 0.6 * (people.lives_alone == "yes")
people["left_care"] = np.where(random.random(n) < 1 / (1 + np.exp(-score)), "yes", "no")
people.loc[n - 60:, "left_care"] = ""  # the last 60 are still in care
people.to_csv("step6_front_end/public/sample_patients.csv", index=False)
