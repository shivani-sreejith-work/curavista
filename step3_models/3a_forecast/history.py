# Shared by all the forecast files: what we knew on each past date
import os
import pandas as pd
from sqlalchemy import create_engine

engine = create_engine(os.getenv("DATABASE_URL", "postgresql+psycopg2://careplan:careplan@localhost:5433/careplan"))
WEEKS_AHEAD = 4
TESTS = 26  # one test every 4 weeks, which covers about 2 years

demand = pd.read_sql("select * from weekly_demand order by place, week", engine, parse_dates=["week"])
latest = demand["week"].max()
start_dates = [latest - pd.Timedelta(weeks=4 * i) for i in range(TESTS, 0, -1)]  # dates we pretend are today


def known_on(date):
    """One column per state, one row per week, using only what was known on that date."""
    past = demand[demand["week"] <= date]
    # a one-week mistake can only be spotted a week later, so the newest week is always kept
    bad = past["low_reporting"] | (past["odd_value"] & (past["week"] < date))
    table = past[~bad].pivot(index="week", columns="place", values="occupancy")
    weeks = pd.date_range(demand["week"].min(), date, freq="7D")
    return table.reindex(weeks).ffill().bfill()


def save(rows, model):
    """Save forecasts in the same shape for every model."""
    table = pd.DataFrame(rows, columns=["start", "place", "weeks_ahead", "forecast"])
    table.insert(0, "model", model)
    table.to_csv(f"data/forecasts/{model}.csv", index=False)
    print(model, "saved", len(table), "forecasts")
