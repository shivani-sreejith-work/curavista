# Opens the MLflow website on your laptop. Press Ctrl + C in the terminal to stop it
import os
import subprocess
import sys
from pathlib import Path

records = f"sqlite:///{Path.home()}/careplan_mlflow/mlflow.db"
print("Open http://localhost:5001 in your browser")
os.environ.update(MLFLOW_DISABLE_TELEMETRY="true", MLFLOW_DISABLE_AGENT_HINT="1")
subprocess.run([sys.executable, "-m", "mlflow", "ui", "--backend-store-uri", records, "--port", "5001", "--workers", "1"])
