# Runs once before the app: switches on the database rules, and fills an empty database (the first time takes a few minutes)
import os
import subprocess
import sys
from pathlib import Path
from sqlalchemy import create_engine, inspect

sys.path.append("step5_back_end")
from secure import BOSS, USERS, secure

secure()
tables = ["forecast", "patient_risk", "ab_tests", "top_advocates", "note_vectors"]
database = inspect(create_engine(BOSS))
ready = all(database.has_table(t) for t in tables) and (Path.home() / "careplan_mlflow/mlflow.db").exists()
if not ready:
    models = create_engine(BOSS).url.set(username="curavista_models", password=USERS["curavista_models"])
    os.environ |= {"DATABASE_URL": models.render_as_string(hide_password=False), "PGUSER": "curavista_models", "PGPASSWORD": USERS["curavista_models"]}
    for step in ["2", "3a", "3b", "3c", "3d", "4"]:
        print(f"\n========== Step {step}", flush=True)
        subprocess.run([sys.executable, f"run_step{step}.py"], check=True)
    os.environ["DATABASE_URL"] = BOSS
subprocess.run([sys.executable, "step5_back_end/keys.py", "first"], check=True)
print("Ready. Open http://localhost:3000")
