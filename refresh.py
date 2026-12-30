# Brings the database and the forecast up to date: Steps 2, 3a and 4, one after another
import subprocess
import sys

for step in ["run_step2.py", "run_step3a.py", "run_step4.py"]:
    print(f"\n========== {step}")
    subprocess.run([sys.executable, step], check=True)
print("\nAll up to date")
