# %% Clean the weekly hospital data (source: CDC NHSN)
import pandas as pd
import numpy as np

df = pd.read_csv("data/raw/hospital_weekly.csv", low_memory=False)

# %% 1. Keep useful columns and give them short names
names = {
    "Week Ending Date": "week",
    "Geographic aggregation": "place",
    "Number of Inpatient Beds": "beds",
    "Number of Inpatient Beds Occupied": "beds_used",
    "Number of ICU Beds": "icu_beds",
    "Number of ICU Beds Occupied": "icu_used",
    "Total COVID-19 Admissions": "covid_admissions",
    "Total Influenza Admissions": "flu_admissions",
    "Total RSV Admissions": "rsv_admissions",
    "Percent Hospitals Reporting Number of Inpatient Beds": "pct_reporting",
}
clean = df[list(names)].rename(columns=names)

# %% 2. Turn text like "771,729" into real dates and numbers
clean["week"] = pd.to_datetime(clean["week"])
for col in clean.columns[2:]:
    clean[col] = pd.to_numeric(clean[col].astype(str).str.replace(",", ""), errors="coerce")

# %% 3. Remove the USA total, regions and small territories
drop = ["USA", "AS", "MP", "VI", "GU"]
clean = clean[~clean["place"].isin(drop) & ~clean["place"].str.startswith("Region")]

# %% 4. Calculate how full hospitals are, in percent
clean["occupancy"] = np.where(clean["beds"] > 0, clean["beds_used"] / clean["beds"] * 100, np.nan)

# %% 5. Remove impossible rows, sort and save
clean = clean[clean["occupancy"].between(1, 100)]
clean = clean.sort_values(["place", "week"]).reset_index(drop=True)
clean.to_csv("data/clean/hospital.csv", index=False)

print("Before:", df.shape, " After:", clean.shape)
print("Places:", clean["place"].nunique(), " Average occupancy:", round(clean["occupancy"].mean(), 1))
