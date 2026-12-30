# Runs Step 3c: what really works?
import subprocess
import sys
from connect import start_database

start_database()
for file, title in {"ab_test": "A/B tests", "causal": "Causal inference"}.items():
    print("\n---", title)
    subprocess.run([sys.executable, f"step3_models/3c_experiments/{file}.py"], check=True)
