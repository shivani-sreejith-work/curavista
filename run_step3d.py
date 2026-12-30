# Runs Step 3d: match patients to advocates, and search notes by meaning
import subprocess
import sys
from connect import start_database

folder = "step3_models/3d_matching_and_notes"
start_database()

print("\n--- Match patients to advocates")
subprocess.run([sys.executable, f"{folder}/matching.py"], check=True)

print("\n--- Search notes by meaning (the first time downloads a small model)")
subprocess.run([sys.executable, f"{folder}/notes_search.py"], check=True)
