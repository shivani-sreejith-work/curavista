# Who works with Curavista? The owner connects hospitals. Each hospital's admin gives keys to its own people
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from access import make_key, only, write_log
from database import ask, ask_one

router = APIRouter(tags=["People"])


class Hospital(BaseModel):
    name: str = Field(min_length=2, max_length=40)


class Pause(BaseModel):
    paused: bool


class Colleague(BaseModel):
    person: str = Field(min_length=1, max_length=40)
    role: Literal["manager", "care", "analyst"]


# ---------- The owner ----------
@router.get("/hospitals")
def hospitals(owner=Depends(only("owner"))):
    """Every connected hospital. The owner sees that a hospital is active, never its numbers, patients or names."""
    return ask("""select p.id, name, paused, count(k.id) filter (where not stopped) as people, max(k.last_seen)::date as last_seen
                  from curavista.places p left join curavista.keys k on place_id = p.id where p.id <> :place group by p.id order by name""", owner)


@router.post("/hospitals")
def connect(new: Hospital, owner=Depends(only("owner"))):
    """Connect a hospital, and get the first key for its admin."""
    made = ask("insert into curavista.places (name) values (:name) on conflict do nothing returning id", owner, name=new.name.strip())
    if not made:
        raise HTTPException(409, "There is already a hospital with this name")
    write_log(owner, f"Connected {new.name.strip()}")
    return {"key": make_key(made[0]["id"], "admin", owner)[0]}


def hospital_of(place_id: int, owner=Depends(only("owner"))):
    if place_id == owner["place_id"]:
        raise HTTPException(404, "Not found")
    return ask_one("select id, name from curavista.places where id = :id", owner, id=place_id) | {"owner": owner}


@router.post("/hospitals/{place_id}/pause")
def pause(change: Pause, hospital=Depends(hospital_of)):
    """Pause a hospital: all its keys stop at once. Its plans stay, so you can switch it on again."""
    ask("update curavista.places set paused = :paused where id = :id", hospital["owner"], paused=change.paused, id=hospital["id"])
    write_log(hospital["owner"], f"{'Paused' if change.paused else 'Switched on'} {hospital['name']}")
    return {"saved": True}


@router.post("/hospitals/{place_id}/key")
def new_admin_key(hospital=Depends(hospital_of)):
    """The admin lost the key or the phone: make a new key, and stop the old one."""
    ask("update curavista.keys set stopped = true where place_id = :id and role = 'admin'", hospital["owner"], id=hospital["id"])
    write_log(hospital["owner"], f"New admin key for {hospital['name']}")
    return {"key": make_key(hospital["id"], "admin", hospital["owner"])[0]}


# ---------- The admin of one hospital ----------
@router.get("/team")
def team(admin=Depends(only("admin"))):
    """Your people, how far your hospital is, and what happened lately."""
    work = ask("select saved is not null as has_numbers, risk_model is not null as has_patients from curavista.workspaces where place_id = :place", admin)
    return {"people": ask("""select k.id, name as person, role, stopped or ends < now() as stopped, last_seen::date
                             from curavista.keys k join curavista.people n on n.key_id = k.id where k.place_id = :place order by stopped, k.id""", admin),
            **(work[0] if work else {"has_numbers": False, "has_patients": False}),
            "log": ask("""select at, coalesce(name, 'Admin') as person, what from curavista.log l left join curavista.people n on n.key_id = l.key_id
                          where l.place_id = :place order by l.id desc limit 12""", admin)}


@router.post("/team")
def invite(new: Colleague, admin=Depends(only("admin"))):
    key, key_id = make_key(admin["place_id"], new.role, admin)
    ask("insert into curavista.people values (:key, :place, :name)", admin, key=key_id, name=new.person)
    write_log(admin, f"Made a key for a {new.role}")
    return {"key": key}


@router.post("/team/{key_id}/stop")
def stop(key_id: int, admin=Depends(only("admin"))):
    """Stop one person's key at once."""
    if not ask("update curavista.keys set stopped = true where id = :id and role <> 'admin' returning id", admin, id=key_id):
        raise HTTPException(404, "Not found")
    write_log(admin, "Stopped a key")
    return {"saved": True}
