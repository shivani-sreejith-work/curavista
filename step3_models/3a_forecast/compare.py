# Score every model on past dates, and pick the best
from pathlib import Path
import pandas as pd
from history import demand, engine, latest, start_dates

forecasts = pd.concat(pd.read_csv(f, parse_dates=["start"]) for f in Path("data/forecasts").glob("*.csv"))
forecasts["week"] = forecasts["start"] + pd.to_timedelta(forecasts["weeks_ahead"] * 7, unit="D")

# 1. Compare each forecast with what really happened, skipping weeks with unreliable numbers
real = demand[~demand["low_reporting"] & ~demand["odd_value"]][["place", "week", "occupancy"]]
tests = forecasts.merge(real, on=["place", "week"])
tests["miss"] = (tests["forecast"] - tests["occupancy"]).abs()

# 2. Pick the winner on the first 13 test dates, then check it on 13 newer ones it was not picked on
tests["round"] = tests["start"].isin(start_dates[:13]).map({True: "pick", False: "check"})
scores = tests.pivot_table(index="model", columns="round", values="miss")[["pick", "check"]]
scores = scores.sort_values("pick").round(2).reset_index()
winner = scores.loc[0, "model"]
print("Average miss, in percentage points (smaller is better)")
print(scores.to_string(index=False))
print("\nWinner:", winner)

# 3. The likely range: 80% of the winner's past misses were smaller than this
ranges = tests[tests["model"] == winner].groupby("weeks_ahead")["miss"].quantile(0.8).rename("range").reset_index()

# 4. Save to PostgreSQL
scores.to_sql("model_scores", engine, if_exists="replace", index=False)
ranges.to_sql("forecast_range", engine, if_exists="replace", index=False)
