# %% Clean the virus variant data (source: CDC genomic surveillance)
import pandas as pd

df = pd.read_csv("data/raw/variants.csv", dtype={"usa_or_hhsregion": str})

# %% 1. Keep useful columns and give them short names
names = {
    "usa_or_hhsregion": "region",
    "week_ending": "week",
    "variant": "variant",
    "share": "share",
    "count_lt10": "small_sample",
    "creation_date": "published",
}
clean = df[list(names)].rename(columns=names)

# %% 2. Turn text into real dates, and shares into percent
clean["week"] = pd.to_datetime(clean["week"])
clean["published"] = pd.to_datetime(clean["published"])
clean["share"] = (clean["share"] * 100).round(2)
clean["small_sample"] = clean["small_sample"].astype(int)

# %% 3. Remove the USA total, so only the 10 health regions are left
clean = clean[clean["region"] != "USA"]

# %% 4. The CDC republishes old weeks, so keep only the newest version of each
newest = clean.groupby(["region", "week"])["published"].transform("max")
clean = clean[clean["published"] == newest]

# %% 5. Sort and save
clean = clean.sort_values(["region", "week", "share"], ascending=[True, True, False])
clean.to_csv("data/clean/variants.csv", index=False)

print("Before:", df.shape, " After:", clean.shape)
print("Regions:", clean["region"].nunique(), " Variants:", clean["variant"].nunique())
print("Dates:", clean["week"].min().date(), "to", clean["week"].max().date())
