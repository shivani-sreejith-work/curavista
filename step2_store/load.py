# %% Load the clean files from Step 1 into PostgreSQL
import os
import pandas as pd
from sqlalchemy import create_engine, text

engine = create_engine(os.getenv("DATABASE_URL", "postgresql+psycopg2://careplan:careplan@localhost:5433/careplan"))

# %% 1. Make a place for the clean tables, and switch on pgvector for notes search later
with engine.begin() as db:
    db.execute(text("create schema if not exists clean"))
    db.execute(text("create extension if not exists vector"))

# %% 2. Copy each clean file into its own table
dates = {"hospital": ["week"], "variants": ["week", "published"]}
for name in ["hospital", "variants", "patients", "advocates", "notes"]:
    table = pd.read_csv(f"data/clean/{name}.csv", parse_dates=dates.get(name))
    table.to_sql(name, engine, schema="clean", if_exists="replace", index=False, chunksize=5000, method="multi")
    print(name, table.shape)
