# A hospital's own numbers: six ways to forecast compete on its own past, and the closest one makes its plan
import json
import warnings
from datetime import date, timedelta
from typing import Literal
import lightgbm as lgb
import numpy as np
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from statsmodels.tsa.arima.model import ARIMA
from statsmodels.tsa.holtwinters import ExponentialSmoothing
from access import only, write_log
from database import ask

router = APIRouter(tags=["A hospital's own numbers"])
AHEAD, NEEDED, YEAR = 4, 16, 52


# ---------- The six ways. Each one gets the past and gives the next 4 weeks ----------
def no_change(past):
    return np.repeat(past[-1], AHEAD)


def recent_level(past):
    level = past[0]
    for value in past[-30:]:
        level = 0.5 * value + 0.5 * level  # newer weeks count more
    return np.repeat(level, AHEAD)


def last_year(past):
    around = [past[len(past) - 54 + n:len(past) - 51 + n].mean() for n in range(AHEAD + 1)]  # 3-week averages, one year ago
    return recent_level(past) + 0.5 * (np.array(around[1:]) - around[0])


def smoothing(past):
    return ExponentialSmoothing(past, trend="add", damped_trend=True).fit().forecast(AHEAD)


def arima(past):
    return ARIMA(past, order=(1, 1, 1)).fit().forecast(AHEAD)


def lightgbm(past):
    """Learns how the number changed, from the last weeks and from the same time last year."""
    def clues(i, n):
        return [past[i] - past[i - 1], past[i] - past[i - 4], past[i] - past[i - 11:i + 1].mean(), past[i - 52 + n] - past[i - 52], n]
    rows = [(clues(i, n), past[i + n] - past[i]) for i in range(52, len(past)) for n in range(1, AHEAD + 1) if i + n < len(past)]
    model = lgb.LGBMRegressor(n_estimators=60, learning_rate=0.05, num_leaves=7, min_child_samples=15, verbose=-1, n_jobs=2)
    model.fit(np.array([r[0] for r in rows]), [r[1] for r in rows])
    return past[-1] + model.predict(np.array([clues(len(past) - 1, n) for n in range(1, AHEAD + 1)]))


# name: the function, and the fewest past weeks it needs
WAYS = {"No change": (no_change, 8), "Recent level": (recent_level, 8), "Exponential smoothing": (smoothing, 12),
        "ARIMA": (arima, 20), "Level and last year": (last_year, 54), "LightGBM": (lightgbm, 76)}


def compete(weeks):
    """Test every way on past dates. The older dates choose the winner, and the newest dates check it."""
    past = np.array([w["full"] for w in weeks], dtype=float)
    ends = range(len(past) - AHEAD, max(8, len(past) - AHEAD - 24) - 1, -1)  # newest first
    check = len(ends) // 3 if len(ends) >= 12 else 0  # with little history, the same dates must do both
    results = {}
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        for name, (way, least) in WAYS.items():
            if min(ends) >= least:
                results[name] = np.array([np.abs(np.maximum(way(past[:end]), 0) - past[end:end + AHEAD]) for end in ends])
        best = min(results, key=lambda name: results[name][check:].mean())
        forecast = np.maximum(WAYS[best][0](past), 0)
    checked = {name: miss[:check or None].mean() for name, miss in results.items()}
    # The likely range: 9 in 10 past misses were smaller. "held" says how often such a range was right on the newest dates
    def likely(miss):
        return np.sort(miss, axis=0)[int(np.ceil(0.9 * len(miss))) - 1]
    held = float((results[best][:check] <= likely(results[best][check:])).mean()) if check else None
    monday = date.fromisoformat(weeks[-1]["week"])
    return {"method": best, "miss": checked[best], "noChange": checked["No change"], "dates": check or len(ends), "held": held,
            "scores": [{"model": name, "check": miss} for name, miss in checked.items()], "enough": len(past) >= YEAR,
            "future": [{"week": str(monday + timedelta(weeks=n + 1)), "forecast": f, "low": max(0, f - r), "high": f + r}
                       for n, (f, r) in enumerate(zip(forecast.tolist(), likely(results[best]).tolist()))]}


# ---------- What a hospital saves. The hospital always comes from the key, never from the request ----------
Day = Field(pattern=r"^\d{4}-\d\d-\d\d$")


class Week(BaseModel):
    week: str = Day
    full: float = Field(ge=0, le=1_000_000)


class PastWeek(BaseModel):
    week: str = Day
    said: int
    low: int
    high: int
    was: float
    needed: int
    had: int


class Moved(BaseModel):
    from_: str = Field(alias="from", pattern=r"^\d{4}-\d\d-\d\d$")


class NextWeek(BaseModel):
    week: str = Day
    forecast: float
    low: float
    high: float


class Score(BaseModel):
    model: str = Field(max_length=40)
    check: float


class Outlook(BaseModel):
    method: str = Field(max_length=40)
    miss: float
    noChange: float
    dates: int
    held: float | None
    enough: bool
    scores: list[Score] = Field(max_length=10)
    future: list[NextWeek] = Field(min_length=4, max_length=4)


class Plan(BaseModel):
    name: str = Field(min_length=1, max_length=40)
    role: Literal["nurses", "carers", "doctors", "staff"]
    staff: int = Field(ge=1, le=5000)
    perStaff: int = Field(ge=1, le=100)
    weeks: list[Week] = Field(min_length=NEEDED, max_length=1000)
    outlook: Outlook
    added: dict[str, list[Literal["extra", "temp"] | Moved]]
    away: dict[str, int]
    past: list[PastWeek] = Field(max_length=1000)


class History(BaseModel):
    weeks: list[Week] = Field(max_length=1000)


@router.post("/place/forecast")
def forecast(history: History, person=Depends(only("manager"))):
    if len(history.weeks) < NEEDED:
        raise HTTPException(422, f"A forecast needs at least {NEEDED} weeks of numbers")
    return compete([w.model_dump() for w in history.weeks])


@router.get("/place")
def saved_plan(person=Depends(only("manager", "analyst"))):
    found = ask("select saved from curavista.workspaces where place_id = :place", person)
    return found[0]["saved"] if found else None


@router.put("/place")
def save_plan(plan: Plan, person=Depends(only("manager"))):
    ask("""insert into curavista.workspaces (place_id, saved) values (:place, cast(:saved as jsonb))
           on conflict (place_id) do update set saved = excluded.saved""", person, saved=json.dumps(plan.model_dump(by_alias=True)))
    write_log(person, "Changed the plan")
    return {"saved": True}
