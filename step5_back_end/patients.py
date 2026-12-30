# The made-up patients of the demo. A hospital's own patients are in own_patients.py
from typing import Literal
import pandas as pd
from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field
from access import only_demo
from champion import engine, load
from database import ask, ask_one
from notes_search import search

router = APIRouter(prefix="/demo", tags=["Demo patients (synthetic)"], dependencies=[Depends(only_demo)])
risk_model, _, _ = load("patient_risk")
conditions = ["Asthma", "Cancer", "Diabetes", "Heart disease", "Kidney disease"]
clues = ["wait_days", "past_visits", "got_reminder", "matching_advocates", "age"]


def table(rows):
    """Turn patients into the columns that the model learned from."""
    rows = pd.DataFrame(rows)
    return pd.concat([rows[clues], pd.get_dummies(rows["condition"])], axis=1).reindex(columns=risk_model.feature_names_in_, fill_value=0).astype(float)


def risk_of(rows):
    return risk_model.predict_proba(rows)[:, 1] * 100


average = table(pd.read_sql("select * from patient_summary", engine)).mean()


def reasons(person):
    """How many points the risk would change if one detail were average instead."""
    row = table([person])
    words = {"wait_days": f"Waited {person['wait_days']} days", "past_visits": f"Past visits: {person['past_visits']}",
             "got_reminder": "Got a reminder" if person["got_reminder"] else "No reminder sent",
             "matching_advocates": f"Matching advocates: {person['matching_advocates']}", "age": f"Age {person['age']}",
             "condition": person["condition"]}
    found = []
    for clue, text in words.items():
        columns = [c for c in conditions if c in row] if clue == "condition" else [clue]
        found.append({"reason": text, "points": round(float(risk_of(row)[0] - risk_of(row.assign(**average[columns]))[0]), 1)})
    return sorted(found, key=lambda r: -abs(r["points"]))


@router.get("/patients")
def patients():
    """Everyone the model scored, highest risk first."""
    return ask("select patient_id::text, risk, level, main_reason, null as choice from patient_risk order by risk desc")


@router.get("/patients/{patient_id}")
def patient(patient_id: int):
    """One patient: risk, reasons, note, and what could help."""
    p = ask_one("""select r.risk, r.level, p.* from patient_risk r join patient_summary p on r.patient_id = p.patient_id
                   where r.patient_id = :id""", id=patient_id)
    helps = []
    if not p["got_reminder"]:
        helps.append(f"A reminder: {p['risk']:.0f}% to about {risk_of(table([p | {'got_reminder': 1}]))[0]:.0f}%")
    for a in ask("""select a.* from top_advocates t join clean.advocates a on t.advocate_id = a.advocate_id
                    where t.patient_id = :id and rank = 1""", id=patient_id):
        helps.append(f"Advocate {a['advocate_id']}, {a['specialty'].lower()}, speaks {a['language']}")
    return {"patient_id": str(patient_id), "risk": p["risk"], "level": p["level"], "note": p["note"], "reasons": reasons(p), "helps": helps,
            "about": f"{p['condition']}, age {p['age']}, speaks {p['language']}"}


class Person(BaseModel):
    wait_days: int = Field(10, ge=0, le=365)
    past_visits: int = Field(2, ge=0, le=100)
    got_reminder: bool = False
    matching_advocates: int = Field(5, ge=0, le=100)
    age: int = Field(60, ge=18, le=110)
    condition: Literal["Asthma", "Cancer", "Diabetes", "Heart disease", "Kidney disease"] = "Diabetes"


@router.post("/risk")
def risk(new: Person):
    """What if? Change the details and see the risk of dropping out."""
    return {"risk": round(float(risk_of(table([new.model_dump()]))[0]), 1)}


@router.get("/notes")
def notes(question: str = Query(min_length=3, max_length=200), limit: int = Query(5, ge=1, le=20)):
    """Search the notes by meaning. A weak match may not answer the question."""
    found = search(question, limit)
    found["match"] = pd.cut(found["similarity"], [-1, 0.2, 0.4, 1], labels=["weak", "fair", "strong"]).astype(str)
    return found.to_dict("records")
