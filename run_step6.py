# Runs Step 6: starts the back end and the website together. Press Ctrl + C in the terminal to stop both
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path
from urllib.request import urlopen

site = Path("step6_front_end")
os.environ["NEXT_TELEMETRY_DISABLED"] = "1"  # don't send usage numbers to the makers of Next.js
npm = shutil.which("npm")
if not npm:
    sys.exit("Node.js is missing. Install it with:  conda install -n careplan -c conda-forge nodejs -y")

if not (site / "node_modules").exists():
    print("Downloading the website's libraries. This happens once")
    subprocess.run([npm, "ci", "--no-audit", "--no-fund"], cwd=site, check=True)
print("Building the website")
subprocess.run([npm, "run", "build"], cwd=site, check=True)


def back_end_answers():
    try:
        return urlopen("http://127.0.0.1:8000/models").status == 200
    except OSError:
        return False


back_end = None if back_end_answers() else subprocess.Popen([sys.executable, "run_step5.py"])
try:
    while not back_end_answers():
        if back_end.poll() is not None:
            sys.exit("The back end stopped. Read the message above, and check that Docker Desktop is open")
        time.sleep(1)
    print("\nReady. Open http://localhost:3000 in your browser\n")
    subprocess.run([npm, "run", "start"], cwd=site)
except KeyboardInterrupt:
    print("\nStopped")
finally:
    if back_end:
        back_end.wait()
