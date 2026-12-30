# Is the forecast champion still accurate? If not, retrain it. Then forecast the next 4 weeks
# Practice alarm:  python step4_model_choice/check.py --drill
import sys
import pandas as pd
from champion import WEEKS_AHEAD, demand, known_on, latest, load, predict, register, train, use_experiment
from next_weeks import publish

real = demand[~demand["low_reporting"] & ~demand["odd_value"]][["place", "week", "occupancy"]]


def average_miss(forecasts, date):
    """Average miss of the forecast, and of the simple guess that nothing changes."""
    week = date + pd.to_timedelta(forecasts["weeks_ahead"] * 7, unit="D")
    tested = forecasts.assign(week=week, guess=forecasts["place"].map(known_on(date).loc[date])).merge(real)
    return [(tested[column] - tested["occupancy"]).abs().mean() for column in ["forecast", "guess"]]


# %% 1. Test the champion on weeks it has never seen
model, trained_until, version = load("hospital_forecast")
dates = pd.date_range(trained_until, latest - pd.Timedelta(weeks=WEEKS_AHEAD), freq="28D")
error = 5 if "--drill" in sys.argv else 0  # the drill makes every forecast 5 points too high
checks = pd.DataFrame([average_miss(predict(model, d).eval("forecast = forecast + @error"), d) for d in dates],
                      index=dates.date, columns=["champion", "simple_guess"])
print(f"Average miss of champion version {version}, in percentage points")
print(checks.round(2).to_string())

# %% 2. Sound the alarm if it is no better than the simple guess
if checks["champion"].mean() < checks["simple_guess"].mean():
    print("Still better than the simple guess, so no retraining is needed")
else:
    print("ALARM: no better than the simple guess. Training a new model")
    test_date = latest - pd.Timedelta(weeks=WEEKS_AHEAD)  # keep the last 4 weeks to compare them fairly
    new_model = train(test_date)
    new_miss, _ = average_miss(predict(new_model, test_date), test_date)
    old_miss = checks["champion"].iloc[-1]
    print(f"On the last 4 weeks, the new model misses by {new_miss:.2f} and the old one by {old_miss:.2f}")
    if new_miss < old_miss:
        use_experiment("Hospital forecast")
        register(new_model, "hospital_forecast", test_date, {"miss_last_4_weeks": new_miss})
        model = new_model

# %% 3. Forecast the next 4 weeks with the champion, for the app
print()
publish(predict(model, latest))
