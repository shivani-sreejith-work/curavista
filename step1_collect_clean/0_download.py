# %% Get the newest public data from the CDC. No key is needed
from pathlib import Path
from urllib.parse import quote
import pandas as pd

only = quote("modeltype='empiric' and time_interval='4_week'")
sources = {
    "hospital_weekly": "https://data.cdc.gov/api/v3/views/ua7e-t2fy/export.csv",
    "variants": f"https://data.cdc.gov/resource/jr58-6ysp.csv?$limit=5000000&$where={only}",
}

# %% Keep the old file if the new one is much shorter, because then something went wrong
for name, address in sources.items():
    file = Path(f"data/raw/{name}.csv")
    new = pd.read_csv(address, dtype=str)
    old_rows = len(pd.read_csv(file, usecols=[0])) if file.exists() else 0
    if len(new) < 0.9 * old_rows or new.empty:
        raise SystemExit(f"{name}: only {len(new):,} rows, but there were {old_rows:,}. The old file stays")
    new.to_csv(file, index=False)
    print(f"{name}: {len(new):,} rows")
