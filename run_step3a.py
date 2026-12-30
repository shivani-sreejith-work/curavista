# Runs Step 3a: compare the models, then forecast the next 4 weeks with the winner
import subprocess
import sys
from connect import start_database

folder = "step3_models/3a_forecast"
start_database()

print("\n--- Which model was most accurate on past dates?")
subprocess.run([sys.executable, f"{folder}/compare.py"], check=True)

print("\n--- Forecast the next 4 weeks")
subprocess.run([sys.executable, f"{folder}/next_weeks.py"], check=True)
