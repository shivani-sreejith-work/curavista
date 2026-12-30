# Use the winner, LightGBM, to forecast the next 4 weeks for every state
import pandas as pd
from history import demand, engine, known_on, latest
from lightgbm_model import forecast


def publish(future):
    """Add the likely range, save the forecast for the app, and show the biggest rises."""
    future = future.merge(pd.read_sql("select * from forecast_range", engine), on="weeks_ahead")
    future["low"] = future["forecast"] - future["range"]
    future["high"] = (future["forecast"] + future["range"]).clip(upper=100)
    future["week"] = latest + pd.to_timedelta(future["weeks_ahead"] * 7, unit="D")
    future["now"] = future["place"].map(known_on(latest).loc[latest])  # the latest number we can trust
    trusted = demand[~demand["low_reporting"]].groupby("place")["week"].max()
    future["now_week"] = future["place"].map(trusted)
    future = future[["place", "week", "weeks_ahead", "forecast", "low", "high", "now", "now_week"]]
    future.to_sql("forecast", engine, if_exists="replace", index=False)

    show = future[future["weeks_ahead"] == 4].set_index("place")[["now", "forecast", "low", "high"]]
    show["change"] = show["forecast"] - show["now"]
    print(f"Biggest rises expected by {future['week'].max().date()}, in percent full")
    print(show.sort_values("change", ascending=False).head(5).round(1).to_string())


if __name__ == "__main__":
    publish(pd.DataFrame(forecast(latest), columns=["start", "place", "weeks_ahead", "forecast"]))
