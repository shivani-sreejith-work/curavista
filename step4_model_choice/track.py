# Record every model and its score in MLflow, and save the two winners
from contextlib import redirect_stdout
from io import StringIO
import pandas as pd
from champion import engine, latest, mlflow, register, train, use_experiment

# %% 1. The seven forecast models from Step 3a
use_experiment("Hospital forecast")
scores = pd.read_sql("select * from model_scores", engine).set_index("model")
for name, score in scores.iterrows():
    with mlflow.start_run(run_name=name):
        mlflow.log_metrics({"miss_pick": score["pick"], "miss_check": score["check"]})

# %% 2. Save the winner. Hold back the last 12 weeks, so we can test it on weeks it has never seen
date = latest - pd.Timedelta(weeks=12)
register(train(date), "hospital_forecast", date, {"miss_check": scores.loc["lightgbm", "check"]})

# %% 3. The two patient risk models from Step 3b
with redirect_stdout(StringIO()):
    import risk  # runs Step 3b again quietly, and gives us its models
use_experiment("Patient risk")
for name, score in risk.scores.items():
    with mlflow.start_run(run_name=name):
        mlflow.log_metric("score", score)
register(risk.model, "patient_risk", latest, {"score": risk.scores[risk.winner]})
