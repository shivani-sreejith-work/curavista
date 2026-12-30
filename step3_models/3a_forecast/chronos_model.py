# Chronos-2: Amazon's AI model, already trained on many other time series
from chronos import Chronos2Pipeline
from history import WEEKS_AHEAD, known_on, save, start_dates

model = Chronos2Pipeline.from_pretrained("amazon/chronos-2", device_map="cpu")

rows = []
for start in start_dates:
    table = known_on(start).rename_axis("week").reset_index()
    long = table.melt("week", var_name="place", value_name="occupancy")
    result = model.predict_df(long, id_column="place", timestamp_column="week", target="occupancy",
                              prediction_length=WEEKS_AHEAD)
    for place, values in result.groupby("place")["predictions"]:
        rows += [(start, place, ahead, value) for ahead, value in enumerate(values, 1)]
save(rows, "chronos2")
