# Runs Step 3b: who may drop out of care, and why
import subprocess
import sys
from connect import start_database

start_database()
subprocess.run([sys.executable, "step3_models/3b_patient_risk/risk.py"], check=True)
