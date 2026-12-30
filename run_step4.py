# Runs Step 4: record the models in MLflow, then check the forecast is still accurate
import subprocess
import sys
from connect import start_database

start_database()

print("\n--- Record the models and save the winners")
subprocess.run([sys.executable, "step4_model_choice/track.py"], check=True)

print("\n--- Is the forecast still accurate?")
subprocess.run([sys.executable, "step4_model_choice/check.py"], check=True)
