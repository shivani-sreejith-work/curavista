# A/B tests: did it really work, or was it luck?
import os
import pandas as pd
from sqlalchemy import create_engine
from statsmodels.stats.power import NormalIndPower
from statsmodels.stats.proportion import confint_proportions_2indep, proportion_effectsize, proportions_ztest
from statsmodels.stats.weightstats import ttest_ind

engine = create_engine(os.getenv("DATABASE_URL", "postgresql+psycopg2://careplan:careplan@localhost:5433/careplan"))
patients = pd.read_sql("select * from patient_summary", engine)
trial = pd.read_csv("data/raw/indomethacin_trial.csv")  # a real hospital trial, 602 patients

# %% 1. Before a test: how many patients do we need to notice a drop from 25% to 20%?
size = proportion_effectsize(0.25, 0.20)
needed = NormalIndPower().solve_power(size, alpha=0.05, power=0.8)
print(f"Patients needed in each group: {needed:.0f}")

# %% 2. Check the coin flip was fair: both groups should look alike before the test
for clue in ["age", "wait_days", "past_visits"]:
    groups = [patients.loc[patients["got_reminder"] == g, clue] for g in [0, 1]]
    print(f"{clue}: {groups[0].mean():.1f} without, {groups[1].mean():.1f} with, p = {ttest_ind(*groups)[1]:.2f}")


# %% 3. Compare the two groups
def ab_test(name, treated, bad_outcome):
    count = bad_outcome.groupby(treated).agg(["sum", "size"])
    (bad_0, n_0), (bad_1, n_1) = count.loc[False], count.loc[True]
    low, high = confint_proportions_2indep(bad_1, n_1, bad_0, n_0, compare="diff")
    p = proportions_ztest([bad_1, bad_0], [n_1, n_0])[1]
    return {"test": name, "without": bad_0 / n_0 * 100, "with": bad_1 / n_1 * 100,
            "change": (bad_1 / n_1 - bad_0 / n_0) * 100, "low": low * 100, "high": high * 100, "p_value": p}


results = pd.DataFrame([
    ab_test("Reminder calls (synthetic)", patients["got_reminder"] == 1, patients["dropped_out"]),
    ab_test("Indomethacin (real trial)", trial["rx"] == "1_indomethacin", (trial["outcome"] == "1_yes").astype(int)),
])
results.to_sql("ab_tests", engine, if_exists="replace", index=False)
print("\nPercent with a bad outcome, and the change with its 95% range")
print(results.to_string(index=False, float_format="{:.1f}".format, formatters={"p_value": "{:.4f}".format}))
