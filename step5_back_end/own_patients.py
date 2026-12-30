# The care team's addresses: bring in your patient list, work through the queue, and save what you decide
import json
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
import own_risk
from access import only, write_log
from database import ask, ask_one

router = APIRouter(tags=["A hospital's own patients"])
care = only("care")


class PatientFile(BaseModel):
    text: str = Field(max_length=5_000_000)
    patient: str = Field(max_length=100)
    left: str = Field(max_length=100)


class Decision(BaseModel):
    choice: Literal["agree", "override"]
    reason: Literal["Already contacted", "The details are wrong", "Needs something else", "I know this patient"] | None = None


@router.post("/patients")
def bring_in(file: PatientFile, person=Depends(care)):
    """Learn from the file and score the current patients. The file itself is not kept, only the scores and reasons."""
    try:
        facts, people = own_risk.learn(file.text, file.patient, file.left)
    except ValueError as problem:
        raise HTTPException(422, str(problem) if "Please" in str(problem) or "patient" in str(problem) else "This file couldn't be read. Save it as a CSV")
    ask("""with gone as (delete from curavista.patients where place_id = :place and patient_id <> all(:ids))
           insert into curavista.patients select :place, p.patient_id, p.risk, p.level, p.reasons
           from jsonb_to_recordset(cast(:people as jsonb)) as p(patient_id text, risk float, level text, reasons jsonb)
           on conflict (place_id, patient_id) do update set risk = excluded.risk, level = excluded.level, reasons = excluded.reasons""",
        person, ids=[p["patient_id"] for p in people], people=json.dumps(people))
    ask("""insert into curavista.workspaces (place_id, risk_model) values (:place, cast(:facts as jsonb))
           on conflict (place_id) do update set risk_model = excluded.risk_model""", person, facts=json.dumps(facts))
    write_log(person, "Brought in a patient list")
    return facts


@router.get("/patients")
def patients(person=Depends(care)):
    """Your patients, highest risk first, with the newest decision."""
    return ask("""select patient_id, risk, level, reasons -> 0 ->> 'reason' as main_reason, choice from curavista.patients p
                  left join lateral (select choice from curavista.choices d where d.place_id = p.place_id and d.patient_id = p.patient_id
                                     order by id desc limit 1) newest on true
                  where place_id = :place order by risk desc""", person)


@router.get("/patients/{patient_id}")
def patient(patient_id: str, person=Depends(care)):
    return ask_one("select patient_id, risk, level, reasons from curavista.patients where place_id = :place and patient_id = :id", person, id=patient_id)


@router.post("/patients/{patient_id}/decision")
def decide(patient_id: str, new: Decision, person=Depends(care)):
    """A person agrees with the model or overrides it. The model never decides alone."""
    if new.choice == "override" and not new.reason:
        raise HTTPException(422, "Please give a reason")
    if not ask("""insert into curavista.choices (place_id, patient_id, risk, choice, reason)
                  select place_id, patient_id, risk, :choice, :reason from curavista.patients where place_id = :place and patient_id = :id returning id""",
               person, choice=new.choice, reason=new.reason if new.choice == "override" else None, id=patient_id):
        raise HTTPException(404, "Not found")
    write_log(person, "Decided about a patient")
    return {"saved": True}


@router.get("/risk-model")
def risk_model(person=Depends(only("care", "analyst"))):
    """How good the risk scores are, and how often the care team agreed."""
    facts = ask("select risk_model from curavista.workspaces where place_id = :place", person)
    return {"facts": facts[0]["risk_model"] if facts else None,
            "decisions": ask("select choice, reason, count(*) as times from curavista.choices where place_id = :place group by choice, reason order by times desc", person)}
