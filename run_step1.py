# Runs all of Step 1: collect and clean
import subprocess
import sys
from pathlib import Path
import duckdb
from dbt.cli.main import dbtRunner

if not Path("data/raw/hospital_weekly.csv").exists():
    print("--- Download the public data (about 70 MB)")
    subprocess.run([sys.executable, "step1_collect_clean/0_download.py"], check=True)

for script in ["1_hospital", "2_variants", "3_synthetic"]:
    print("\n---", script)
    subprocess.run([sys.executable, f"step1_collect_clean/{script}.py"], check=True)

print("\n--- dbt: join and test the tables")
result = dbtRunner().invoke(["build", "--project-dir", "dbt", "--profiles-dir", "dbt"])
if not result.success:
    sys.exit("dbt found a problem. Read the red lines above.")

print("\n--- Final table")
with duckdb.connect("data/careplan.duckdb") as db:
    print(db.sql("""select place, week, round(occupancy, 1) as occupancy, top_variant, top_share
                    from weekly_demand where top_variant is not null
                    order by week desc, place limit 5"""))
