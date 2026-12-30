# Who may come in? Each access key belongs to one hospital and one role: admin, manager, care or analyst.
# The owner of Curavista has a key too. It adds hospitals, but it can't see what they save.
# The database only stores a scrambled copy (a hash) of each key, so a stolen database lets nobody in
import os
import secrets
import time
from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field
import phone
from database import ask
from phone import LETTERS, scramble

HOURS, IDLE, TRIES = 12, 15, 10  # a visit ends after 12 hours, or after 15 minutes without doing anything
wrong = {}  # when each computer, and each key, had a wrong try
router = APIRouter(tags=["Sign in"])


def make_key(place_id, role, who=None, days=365):
    """Make a key. It is shown once and can't be looked up later. Gives the key and its number."""
    key = "CURA-" + "-".join("".join(secrets.choice(LETTERS) for _ in range(4)) for _ in range(4))
    made = ask("""insert into curavista.keys (key_hash, role, place_id, ends)
                  values (:hash, :new_role, :new_place, now() + :days * interval '1 day') returning id""",
               who, hash=scramble(key), new_role=role, new_place=place_id, days=days)
    return key, made[0]["id"]


def write_log(who, what):
    """Remember who did what, without names. The same thing within 10 minutes is written once."""
    ask("""insert into curavista.log (key_id, place_id, what) select :key, :place, :what where not exists
           (select 1 from curavista.log where key_id = :key and what = :what and at > now() - interval '10 minutes')""", who, key=who["key_id"], what=what)


def person_of(key_id, place_id, secret=None):
    """The person behind a key, or None if the key was stopped, is too old, or the hospital is paused."""
    found = ask("""select k.id as key_id, k.role, k.phone_secret, k.phone_ready, p.id as place_id, p.name as place
                   from curavista.keys k join curavista.places p on k.place_id = p.id
                   where k.id = :key and k.ends > now() and not k.stopped and not p.paused""", {"key_id": key_id, "place_id": place_id}, secret, key=key_id)
    return found[0] if found else None


def visitor(curavista_visit: str = Cookie("")):
    """The person who is signed in, or None for someone who is viewing the demo."""
    visit = ask("""update curavista.visits set seen = now() where token_hash = :hash and ends > now()
                   and seen > now() - :idle * interval '1 minute' returning key_id, place_id""", None, scramble(curavista_visit), hash=scramble(curavista_visit), idle=IDLE)
    return person_of(**visit[0]) if visit else None


def only(*roles):
    """Guards an address: you need a key with one of these roles."""
    def check(person=Depends(visitor)):
        if not person:
            raise HTTPException(401, "Please sign in with an access key")
        if person["role"] not in roles:
            raise HTTPException(403, "Your key is for another role")
        return person
    return check


def only_demo(person=Depends(visitor)):
    """Guards the sample numbers. A hospital with a key works with its own numbers instead."""
    if person:
        raise HTTPException(403, "This belongs to the demo")


class Key(BaseModel):
    key: str = Field(max_length=100)
    code: str | None = Field(None, max_length=20)


def refuse(message, *names):
    for name in names:
        wrong[name] = [*wrong.get(name, []), time.time()]
    raise HTTPException(401, message)


@router.post("/login")
def login(typed: Key, request: Request, response: Response):
    key, code = typed.key.strip().upper(), (typed.code or "").replace(" ", "")
    computer = request.headers.get("x-forwarded-for", request.client.host).split(",")[-1].strip()
    for name in [computer, scramble(key)]:
        wrong[name] = [t for t in wrong.get(name, []) if t > time.time() - 900]
        if len(wrong[name]) >= TRIES:
            raise HTTPException(429, "Too many wrong tries. Please wait 15 minutes")
    found = ask("select id as key_id, place_id from curavista.keys where key_hash = :hash", None, scramble(key), hash=scramble(key))
    person = found and person_of(**found[0])
    if not person:
        refuse("This key doesn't work. Check it, or ask for a new one", computer)

    spare = {}
    if person["role"] in phone.NEEDED_FOR:
        if not code:
            return {"needs": "code"} if person["phone_ready"] else phone.set_up(person, key)
        if person["phone_secret"] and phone.right_code(person, key, code):
            if not person["phone_ready"]:
                spare = {"spare_codes": phone.new_spare_codes(person, key)}
        elif not (person["phone_ready"] and phone.used_spare_code(person, key, code)):
            refuse("This code doesn't work. Wait for the next one and try again", computer, scramble(key))

    token = secrets.token_urlsafe(32)
    ask("""insert into curavista.visits (token_hash, ends, key_id, place_id) values (:hash, now() + :hours * interval '1 hour', :key, :place)""",
        person, scramble(token), hash=scramble(token), hours=HOURS, key=person["key_id"])
    ask("update curavista.keys set last_seen = now() where id = :key", person, scramble(key), key=person["key_id"])
    write_log(person, "Signed in")
    # httponly: scripts on the page can't read it. Set ONLINE=1 on a real server, so it only travels over https
    response.set_cookie("curavista_visit", token, max_age=HOURS * 3600, httponly=True, samesite="lax", secure=os.getenv("ONLINE") == "1")
    return me(person) | spare


@router.post("/logout")
def logout(response: Response, curavista_visit: str = Cookie("")):
    ask("delete from curavista.visits where token_hash = :hash", None, scramble(curavista_visit), hash=scramble(curavista_visit))
    response.delete_cookie("curavista_visit")
    return {"role": None, "place": None}


@router.get("/me")
def me(person=Depends(visitor)):
    return {"role": person and person["role"], "place": person and person["place"]}
