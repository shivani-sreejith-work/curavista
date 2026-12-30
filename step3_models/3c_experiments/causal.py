# Causal inference: what if nobody ran a fair test? (synthetic patients)
import os
import numpy as np
import pandas as pd
from sqlalchemy import create_engine
from statsmodels.api import OLS, Logit, add_constant
from statsmodels.stats.proportion import confint_proportions_2indep
from statsmodels.treatment.treatment_effects import TreatmentEffect

engine = create_engine(os.getenv("DATABASE_URL", "postgresql+psycopg2://careplan:careplan@localhost:5433/careplan"))
patients = pd.read_sql("select * from patient_summary order by patient_id", engine)


def simple_gap(data):
    """Change in drop-off, with its 95% range."""
    called, others = [data.loc[data["got_reminder"] == g, "dropped_out"] for g in [1, 0]]
    low, high = confint_proportions_2indep(called.sum(), len(called), others.sum(), len(others), compare="diff")
    return [(called.mean() - others.mean()) * 100, low * 100, high * 100]


# %% 1. Make an unfair version: staff mostly call the patients who waited longest
rng = np.random.default_rng(42)
chance_of_call = 1 / (1 + np.exp(-(patients["wait_days"] - 10) / 10))
chance_kept = np.where(patients["got_reminder"] == 1, chance_of_call, 1 - chance_of_call)
unfair = patients[rng.random(len(patients)) < chance_kept]


# %% 2. Adjust for who got called, with a doubly robust method (AIPW)
def adjusted_gap(data):
    clues = add_constant(data[["wait_days", "past_visits", "age"]])
    who_got_called = Logit(data["got_reminder"], clues).fit(disp=0)
    who_dropped_out = OLS(data["dropped_out"], clues)
    effect = TreatmentEffect(who_dropped_out, data["got_reminder"], results_select=who_got_called)
    result = effect.aipw()
    return [result.effect[0] * 100, *(result.conf_int()[0] * 100)]


# %% 3. Compare with the fair test, which we can trust
shuffled = unfair.assign(got_reminder=rng.permutation(unfair["got_reminder"]))
results = pd.DataFrame.from_dict({
    "Fair test": simple_gap(patients),
    "Unfair data, simple comparison": simple_gap(unfair),
    "Unfair data, adjusted": adjusted_gap(unfair),
    "Safety check, fake reminders": adjusted_gap(shuffled),
}, orient="index", columns=["change", "low", "high"]).rename_axis("method").reset_index()
results.to_sql("causal_results", engine, if_exists="replace", index=False)
print("Change in drop-off from reminders, in percentage points, with its 95% range")
print(results.round(1).to_string(index=False))
