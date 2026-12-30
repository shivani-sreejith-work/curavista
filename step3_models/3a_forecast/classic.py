# The classic models: simple guess, exponential smoothing, ARIMA and Prophet
import logging
import warnings
import pandas as pd
from joblib import Parallel, delayed
from prophet import Prophet
from statsmodels.tsa.arima.model import ARIMA
from statsmodels.tsa.holtwinters import ExponentialSmoothing
from history import WEEKS_AHEAD, known_on, save, start_dates


def simple_guess(y):  # nothing changes from this week
    return [y.iloc[-1]] * WEEKS_AHEAD


def exponential_smoothing(y):
    return ExponentialSmoothing(y, trend="add", damped_trend=True).fit().forecast(WEEKS_AHEAD)


def arima(y):
    return ARIMA(y, order=(1, 1, 1)).fit().forecast(WEEKS_AHEAD)


def prophet(y):
    logging.getLogger("cmdstanpy").disabled = True
    model = Prophet(weekly_seasonality=False, daily_seasonality=False)
    model.fit(pd.DataFrame({"ds": y.index, "y": y.values}))
    return model.predict(model.make_future_dataframe(WEEKS_AHEAD, freq="7D", include_history=False))["yhat"]


def forecast(model, start, place, y):
    warnings.filterwarnings("ignore")
    return [(start, place, i, value) for i, value in enumerate(model(y), 1)]


history = {start: known_on(start) for start in start_dates}
for model in [simple_guess, exponential_smoothing, arima, prophet]:
    jobs = [delayed(forecast)(model, start, place, table[place]) for start, table in history.items() for place in table]
    results = Parallel(n_jobs=2)(jobs)  # 2 cores keeps a laptop cool
    save([row for rows in results for row in rows], model.__name__)
