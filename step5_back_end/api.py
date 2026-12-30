# The back end: the website asks a question at an address, and this file sends back the answer
import sys
import pandas as pd
from fastapi import APIRouter, Depends, FastAPI, HTTPException, Query

sys.path += ["step3_models/3d_matching_and_notes", "step4_model_choice", "step5_back_end"]
import access
import own_forecast
import own_patients
import patients
import people
from champion import load
from database import ask, ask_one
from history import latest
from past import look_back, scores
from reasons import version, why

app = FastAPI(title="Care demand planner", description="Hospital data is real (CDC). Patients, advocates and notes "
              "are synthetic. This tool gives advice for planning, and people make the decisions.")
_, trained_until, _ = load("hospital_forecast")
# Public CDC numbers for the demo. Hospitals with a key use their own numbers (own_forecast.py)
demo = APIRouter(dependencies=[Depends(access.only_demo)])


# ---------- Hospital demand ----------
@demo.get("/states", tags=["Hospital demand"])
def states(weeks_ahead: int = Query(4, ge=1, le=4)):
    """Every state: how full it is now, and 1 to 4 weeks from now. For the map.
    check_first is true if the reported beds jumped by over 25% in one week of the past 26. Then different hospitals
    are reporting, so a rise or fall may not be real."""
    return ask("""with steps as (
                      select place, week, beds / lag(beds) over (partition by place order by week) - 1 as jump
                      from weekly_demand where not low_reporting),
                  jumps as (
                      select place, max(abs(jump)) > 0.25 as check_first from steps
                      where week > (select max(week) from weekly_demand) - interval '26 weeks' group by place)
                  select f.place, now, now_week, forecast, low, high, forecast - now as change, coalesce(check_first, true) as check_first
                  from forecast f left join jumps j on f.place = j.place
                  where weeks_ahead = :n order by change desc""", n=weeks_ahead)


@demo.get("/forecast/{place}", tags=["Hospital demand"])
def forecast(place: str, past_weeks: int = Query(52, ge=1, le=400)):
    """The past weeks and the next 4 weeks for one state, such as MO."""
    place = place.upper()
    ask_one("select 1 from forecast where place = :place", place=place)
    past = ask("""select week, occupancy, low_reporting, odd_value from weekly_demand
                  where place = :place order by week desc limit :n""", place=place, n=past_weeks)
    future = ask("""select week, weeks_ahead, forecast, low, high, now, now_week from forecast
                    where place = :place order by week""", place=place)
    return {"place": place, "model_version": version, "past": past[::-1], "future": future}


@demo.get("/history", tags=["Hospital demand"])
def history():
    """The past 52 weeks for every state, emptiest first. For the 3D chart."""
    rows = pd.DataFrame(ask("""select place, week, case when not low_reporting then occupancy end as occupancy from weekly_demand
                               where week > (select max(week) from weekly_demand) - interval '52 weeks'"""))
    table = rows.pivot(index="place", columns="week", values="occupancy").astype(float)
    table = table.loc[table.mean(axis=1).sort_values().index].round(1)
    return {"weeks": [str(week)[:10] for week in table.columns],
            "places": [{"place": place, "values": [None if pd.isna(v) else v for v in row]} for place, row in zip(table.index, table.values)]}


@demo.get("/why/{place}", tags=["Hospital demand"])
def reasons(place: str, weeks_ahead: int = Query(4, ge=1, le=4)):
    """What the model relied on. These are clues it used, not proven causes."""
    ask_one("select 1 from forecast where place = :place", place=place.upper())
    return {"place": place.upper(), "weeks_ahead": weeks_ahead, "reasons": why(place.upper(), weeks_ahead)}


# ---------- Evidence ----------
@demo.get("/past", tags=["Evidence"])
def past_scores():
    """How far off the model and a simple guess were, on each of 26 past dates."""
    return scores()


@demo.get("/past/{place}", tags=["Evidence"])
def past(place: str, date: str):
    """Go back to a past date: the forecast made with what was known then, and what really happened."""
    found = look_back(place.upper(), date)
    if not found:
        raise HTTPException(404, "Not found. Use a date from /past")
    return found


@demo.get("/health", tags=["Evidence"])
def health():
    """Is everything fresh? The newest data, the model in use and the size of the database."""
    size = ask_one("""select (select count(*) from weekly_demand) as hospital_rows, (select count(*) from patient_summary) as patients,
                      (select count(*) from note_vectors) as notes""")
    return {"latest_week": str(latest.date()), "model_version": int(version), "trained_until": str(trained_until.date()), **size}


@demo.get("/experiments", tags=["Evidence"])
def experiments():
    """What really worked: the A/B tests and the causal analysis."""
    return {"ab_tests": ask("select * from ab_tests"), "causal": ask("select * from causal_results")}


@demo.get("/models", tags=["Evidence"])
def models():
    """How accurate each forecast model was on past dates."""
    return ask('select * from model_scores order by "pick"')


app.include_router(access.router)
app.include_router(people.router)
app.include_router(own_forecast.router)
app.include_router(own_patients.router)
app.include_router(patients.router)
app.include_router(demo)
