# %% Run every SQL question and print the answer
import os
from pathlib import Path
import pandas as pd
from sqlalchemy import create_engine

engine = create_engine(os.getenv("DATABASE_URL", "postgresql+psycopg2://careplan:careplan@localhost:5433/careplan"))

for file in sorted(Path("step2_store/questions").glob("*.sql")):
    sql = file.read_text()
    print("\n" + sql.splitlines()[0])  # the first line is the question
    print(pd.read_sql(sql, engine).to_string(index=False))
