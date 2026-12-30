# Runs Step 5: starts the back end. Press Ctrl + C in the terminal to stop it
import os
import subprocess
import sys
from pathlib import Path

from sqlalchemy import create_engine, inspect

from connect import URL, start_database

start_database()

# An older forecast has no now_week column, so it must be made again first
database = inspect(create_engine(URL))
columns = [c["name"] for c in database.get_columns("forecast")] if database.has_table("forecast") else []
saved_models = Path.home() / "careplan_mlflow" / "mlflow.db"
if "now_week" not in columns or not saved_models.exists():
    print("The forecast needs an update first. This takes a few minutes and happens once")
    subprocess.run([sys.executable, "refresh.py"], check=True)

subprocess.run([sys.executable, "step5_back_end/keys.py", "first"], check=True)  # makes your first keys, once
sys.path.append("step5_back_end")
from secure import secure

os.environ["DATABASE_URL"] = secure()  # from here on, the website uses a database user that must follow the rules
print("\nStarting. When you see 'startup complete', open http://localhost:8000/docs in your browser\n")
try:
    subprocess.run([sys.executable, "-m", "uvicorn", "api:app", "--app-dir", "step5_back_end", "--port", "8000", "--no-access-log"])
except KeyboardInterrupt:
    print("Back end stopped")
