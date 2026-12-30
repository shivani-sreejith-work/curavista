# Shared by Step 4: where MLflow keeps its records, and how the forecast model is trained and used
import os
import sys
from pathlib import Path
import pandas as pd
from lightgbm import LGBMRegressor
from sklearn.multioutput import MultiOutputRegressor

os.environ.update(MLFLOW_DISABLE_TELEMETRY="true", MLFLOW_DISABLE_AGENT_HINT="1", MLFLOW_LOGGING_LEVEL="ERROR")
import mlflow

sys.path += ["step3_models/3a_forecast", "step3_models/3b_patient_risk"]
from history import WEEKS_AHEAD, demand, engine, known_on, latest
from lightgbm_model import SETTINGS, make_features

home = Path.home() / "careplan_mlflow"  # outside the project folder, so your records are never lost
home.mkdir(exist_ok=True)
mlflow.set_tracking_uri(f"sqlite:///{home}/mlflow.db")
TRUSTED = ["collections.OrderedDict", "lightgbm.basic.Booster", "lightgbm.sklearn.LGBMRegressor"]


def use_experiment(name):
    if not mlflow.get_experiment_by_name(name):
        mlflow.create_experiment(name, artifact_location=(home / "files").as_uri())
    mlflow.set_experiment(name)


def train(date):
    """Train the winning model on everything known on that date. One model for each week ahead."""
    table = known_on(date)
    x = make_features(table)
    now = table.stack().reindex(x.index)
    changes = pd.DataFrame({n: table.shift(-n).stack().reindex(x.index) - now for n in range(1, WEEKS_AHEAD + 1)})
    known = changes.notna().all(axis=1)
    return MultiOutputRegressor(LGBMRegressor(**SETTINGS)).fit(x[known], changes[known])


def predict(model, date):
    """Forecast every state for the next 4 weeks, starting from that date."""
    table = known_on(date)
    x = make_features(table).loc[[date]]
    now = table.loc[date].to_numpy()[:, None]
    result = pd.DataFrame(now + model.predict(x), index=table.columns, columns=range(1, WEEKS_AHEAD + 1))
    long = result.rename_axis("place").reset_index().melt("place", var_name="weeks_ahead", value_name="forecast")
    return long.astype({"weeks_ahead": int})


def register(model, name, date, scores):
    """Save a model in MLflow and make it the champion, which is the one the app uses."""
    with mlflow.start_run(run_name=f"{name} champion"):
        mlflow.log_metrics(scores)
        saved = mlflow.sklearn.log_model(model, name="model", registered_model_name=name,
                                         skops_trusted_types=TRUSTED)
    version, client = saved.registered_model_version, mlflow.MlflowClient()
    client.set_model_version_tag(name, version, "trained_until", str(date)[:10])
    client.set_registered_model_alias(name, "champion", version)
    print(f"{name}: version {version} is now the champion")


def load(name):
    """Get the champion, and the last date it learned from."""
    details = mlflow.MlflowClient().get_model_version_by_alias(name, "champion")
    model = mlflow.sklearn.load_model(f"models:/{name}@champion")
    return model, pd.Timestamp(details.tags["trained_until"]), details.version
