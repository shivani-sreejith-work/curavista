# Runs all of Step 2: store the tables in PostgreSQL
import subprocess
import sys
from dbt.cli.main import dbtRunner
from connect import start_database

print("\n--- Start PostgreSQL (the first time downloads it)")
start_database()

print("\n--- Load the clean tables")
subprocess.run([sys.executable, "step2_store/load.py"], check=True)

print("\n--- dbt: join and test the tables, now in PostgreSQL")
result = dbtRunner().invoke(["build", "--project-dir", "dbt", "--profiles-dir", "dbt", "--target", "postgres"])
if not result.success:
    sys.exit("dbt found a problem. Read the red lines above.")

print("\n--- Ask SQL questions")
subprocess.run([sys.executable, "step2_store/ask.py"], check=True)
