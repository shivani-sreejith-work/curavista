# Why does the forecast go up or down? SHAP values, grouped into plain English
import pandas as pd
from champion import known_on, latest, load, make_features

model, _, version = load("hospital_forecast")
clues = make_features(known_on(latest)).loc[[latest]]

groups = {
    "Recent weeks in this state": ["change_1w", "change_2w", "change_3w", "change_4w", "change_8w"],
    "How full it is compared with the last 6 months": ["vs_half_year"],
    "What happened at this time last year": ["last_year_1w", "last_year_2w", "last_year_3w", "last_year_4w"],
    "What the whole country is doing": ["country_1w", "country_4w"],
    "Time of year": ["week_of_year"],
    "This state's own pattern": ["place"],
}


def why(place, weeks_ahead):
    """How many percentage points each reason adds to, or takes from, the forecast."""
    one_model = model.estimators_[weeks_ahead - 1]
    row = clues[clues["place"] == place]
    pushes = pd.Series(one_model.predict(row, pred_contrib=True)[0], index=[*clues.columns, "usual"])  # SHAP values
    reasons = [{"reason": name, "points": round(float(pushes[columns].sum()), 2)} for name, columns in groups.items()]
    reasons.append({"reason": "Usual change for any state", "points": round(float(pushes["usual"]), 2)})
    return sorted(reasons, key=lambda r: -abs(r["points"]))
