# LightGBM: one machine learning model that learns from all 52 places together
import pandas as pd
from lightgbm import LGBMRegressor
from history import WEEKS_AHEAD, engine, known_on, save, start_dates

SETTINGS = dict(objective="mae", n_estimators=300, learning_rate=0.03, num_leaves=15, min_child_samples=50,
                subsample=0.8, subsample_freq=1, colsample_bytree=0.8, random_state=0, n_jobs=1, verbose=-1)


def make_features(table):
    """Clues for each place and week. Each clue looks only backwards."""
    average = table.mean(axis=1)
    clues = {f"change_{n}w": table - table.shift(n) for n in [1, 2, 3, 4, 8]}
    clues["vs_half_year"] = table - table.rolling(26, min_periods=8).mean()
    for n in range(1, WEEKS_AHEAD + 1):  # what happened next at this time last year
        clues[f"last_year_{n}w"] = table.shift(52 - n) - table.shift(52)
    for n in [1, 4]:  # is the whole country rising or falling?
        clues[f"country_{n}w"] = table.apply(lambda _: average - average.shift(n))
    x = pd.DataFrame({name: clue.stack() for name, clue in clues.items()})
    x["week_of_year"] = x.index.get_level_values(0).isocalendar().week.values.astype(int)
    x["place"] = pd.Categorical(x.index.get_level_values(1))
    return x


def add_variants(x):
    """Add how common the top variant was. The CDC publishes about 4 weeks late, so wait 4 weeks."""
    top = pd.read_sql("""select s.place, v.variant_week + interval '28 days' as known, v.top_share
                         from top_variant v join state_region s on v.region = s.region""", engine)
    top = top.pivot(index="known", columns="place", values="top_share")
    share = top.reindex(x.index.get_level_values(0).unique(), method="ffill")
    change = share - share.shift(4)
    return x.assign(top_share=share.stack().reindex(x.index), share_change=change.stack().reindex(x.index))


def forecast(start, variants=False):
    table = known_on(start)
    x = add_variants(make_features(table)) if variants else make_features(table)
    today = x.index.get_level_values(0) == start
    now = table.stack().reindex(x.index)
    rows = []
    for ahead in range(1, WEEKS_AHEAD + 1):
        change = table.shift(-ahead).stack().reindex(x.index) - now  # learn the change, not the level
        known = change.notna()
        model = LGBMRegressor(**SETTINGS).fit(x[known], change[known])
        values = now[today] + model.predict(x[today])
        rows += [(start, place, ahead, value) for (_, place), value in values.items()]
    return rows


if __name__ == "__main__":
    save([row for start in start_dates for row in forecast(start)], "lightgbm")
    save([row for start in start_dates for row in forecast(start, variants=True)], "lightgbm_with_variants")
