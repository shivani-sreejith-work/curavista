# The forecasts we would have made on 26 past dates, next to what really happened
import pandas as pd
from history import demand, engine, known_on

forecasts = pd.read_csv("data/forecasts/lightgbm.csv", parse_dates=["start"])
forecasts["week"] = forecasts["start"] + pd.to_timedelta(forecasts["weeks_ahead"] * 7, unit="D")
real = demand[~demand["low_reporting"] & ~demand["odd_value"]][["place", "week", "occupancy"]]
forecasts = forecasts.merge(real, on=["place", "week"], how="left").rename(columns={"occupancy": "real"})
forecasts = forecasts.merge(pd.read_sql("select * from forecast_range", engine), on="weeks_ahead")
known = {date: known_on(date) for date in forecasts["start"].unique()}
forecasts["now"] = [known[start].at[start, place] for start, place in zip(forecasts["start"], forecasts["place"])]


def scores():
    """For each date: how far off the model was, and how far off a simple guess that nothing changes was."""
    miss = pd.DataFrame({"date": forecasts["start"].dt.strftime("%Y-%m-%d"),
                         "model": (forecasts["forecast"] - forecasts["real"]).abs(),
                         "guess": (forecasts["now"] - forecasts["real"]).abs()})
    return miss.groupby("date").mean().round(2).reset_index().to_dict("records")


def look_back(place, date):
    """What we knew on that date, what the model said, and what really happened. Real is empty if the number was unreliable."""
    chosen = forecasts[(forecasts["place"] == place) & (forecasts["start"] == date)].sort_values("weeks_ahead")
    if chosen.empty:
        return None
    before = known[pd.Timestamp(date)][place].tail(26)
    return {"place": place, "date": date,
            "past": [{"week": str(week.date()), "occupancy": round(value, 1)} for week, value in before.items()],
            "future": [{"week": str(r.week.date()), "forecast": round(r.forecast, 1), "low": round(r.forecast - r.range, 1),
                        "high": round(min(r.forecast + r.range, 100), 1), "real": None if pd.isna(r.real) else round(r.real, 1)}
                       for r in chosen.itertuples()]}
