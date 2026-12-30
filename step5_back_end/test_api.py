# Checks that every address answers correctly:  python -m pytest step5_back_end
from datetime import date, timedelta
from pathlib import Path
import os
import sys
import pyotp
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text

sys.path += ["step4_model_choice", "step5_back_end"]
import secure

os.environ["DATABASE_URL"] = secure.secure()  # test as the website's own database user
from api import app
from access import wrong
from phone import scramble
from database import ask, engine

boss = create_engine(secure.BOSS)

demo = TestClient(app)
WEEKS = [{"week": str(date(2024, 12, 30) + timedelta(weeks=i)), "full": 190 + (i * 7) % 13} for i in range(60)]
PATIENTS = {"text": Path("step6_front_end/public/sample_patients.csv").read_text(), "patient": "patient", "left": "left_care"}


def run(sql, **values):
    """Ask as the database's boss, who sees everything."""
    with boss.begin() as db:
        found = db.execute(text(sql), values)
        return found.fetchall() if found.returns_rows else []


def with_key(key):
    """Sign in with a key, and with a phone if the role needs one."""
    person = TestClient(app)
    answer = person.post("/login", json={"key": key}).json()
    if answer.get("needs") == "setup":
        person.phone = pyotp.TOTP(answer["secret"])
        answer = person.post("/login", json={"key": key, "code": person.phone.now()}).json()
        person.spare = answer["spare_codes"]
    assert answer["role"]
    person.key = key
    return person


class TestHospital:
    """A new hospital, connected by the owner, whose admin gives keys to three people."""
    __test__ = False

    def __init__(self, name):
        self.admin = with_key(owner.post("/hospitals", json={"name": name}).json()["key"])
        self.manager, self.care, self.analyst = [with_key(self.invite(role)) for role in ["manager", "care", "analyst"]]

    def invite(self, role):
        return self.admin.post("/team", json={"person": f"The {role}", "role": role}).json()["key"]


NAMES = ["Test owner", "Test hospital A", "Test hospital B"]
run("delete from curavista.places where name = any(:names)", names=NAMES)
run("insert into curavista.places (name) values ('Test owner')")
run("""insert into curavista.keys (key_hash, role, place_id, ends) select :hash, 'owner', id, now() + interval '1 day'
       from curavista.places where name = 'Test owner'""", hash=scramble("OWNER-KEY-FOR-TESTS"))
owner = with_key("OWNER-KEY-FOR-TESTS")
a, b = TestHospital(NAMES[1]), TestHospital(NAMES[2])


@pytest.fixture(scope="module", autouse=True)
def clean_up():
    yield
    run("delete from curavista.places where name = any(:names)", names=NAMES)  # keys, patients, decisions and the log go too


def plan(**change):
    outlook = a.manager.post("/place/forecast", json={"weeks": WEEKS}).json()
    return {"name": "A", "role": "nurses", "staff": 40, "perStaff": 5, "weeks": WEEKS, "outlook": outlook, "away": {}, "past": [],
            "added": {"2026-02-23": ["extra", {"from": "2026-03-02"}]}} | change


@pytest.mark.parametrize("address", ["/states", "/history", "/forecast/MO", "/why/MO", "/demo/patients", "/demo/patients/1929",
                                     "/demo/notes?question=who needs a ride", "/experiments", "/models", "/past", "/health"])
def test_every_address_answers(address):
    assert demo.get(address).status_code == 200


@pytest.mark.parametrize("address, code", [("/forecast/XX", 404), ("/why/XX", 404), ("/demo/patients/0", 404),
                                           ("/past/MO?date=2020-01-01", 404), ("/past/XX?date=2026-11-21", 404),
                                           ("/why/MO?weeks_ahead=9", 422)])
def test_wrong_questions_get_a_clear_error(address, code):
    assert demo.get(address).status_code == code


def test_reasons_add_up_to_the_forecast_change():
    mo = demo.get("/forecast/MO").json()
    change = mo["future"][3]["forecast"] - mo["future"][3]["now"]
    assert sum(r["points"] for r in demo.get("/why/MO").json()["reasons"]) == pytest.approx(change, abs=0.05)


def test_every_forecast_starts_from_a_recent_week():
    weeks = [state["now_week"] for state in demo.get("/states").json()]
    assert sum(week < "2026-11-15" for week in weeks) <= 2  # Puerto Rico rarely has enough hospitals reporting


def test_waiting_raises_risk_and_reminders_lower_it():
    def risk(**details):
        return demo.post("/demo/risk", json=details).json()["risk"]
    assert risk(wait_days=60) > risk(wait_days=5)
    assert risk(got_reminder=True) < risk(got_reminder=False)


def test_history_has_a_full_year_for_every_state():
    history = demo.get("/history").json()
    assert len(history["weeks"]) == 52 and len(history["places"]) == 52
    assert all(len(place["values"]) == 52 for place in history["places"])


def test_states_where_the_reporting_hospitals_changed_are_marked():
    marked = {s["place"]: s["check_first"] for s in demo.get("/states").json()}
    assert marked["DE"] and not marked["MN"]  # Delaware's reported beds went from 1,473 to 3,193 in one week


def test_looking_back_uses_only_what_was_known_then():
    date = demo.get("/past").json()[-1]["date"]
    found = demo.get(f"/past/MN?date={date}").json()
    assert found["past"][-1]["week"] == date and all(week["week"] > date for week in found["future"])


def test_past_scores_agree_with_the_model_table():
    newest = demo.get("/past").json()[-13:]  # the 13 dates that were not used to choose the model
    table = {m["model"]: m["check"] for m in demo.get("/models").json()}
    for column, model in [("model", "lightgbm"), ("guess", "simple_guess")]:
        assert sum(day[column] for day in newest) / 13 == pytest.approx(table[model], abs=0.03)


# ---------- A hospital's own numbers ----------
def test_a_new_hospital_starts_empty():
    new = b.admin.get("/team").json()
    assert not new["has_numbers"] and not new["has_patients"]
    assert b.manager.get("/place").json() is None and b.care.get("/patients").json() == []
    assert b.analyst.get("/risk-model").json() == {"facts": None, "decisions": []}


def test_the_models_compete_on_the_hospitals_own_past():
    found = a.manager.post("/place/forecast", json={"weeks": WEEKS}).json()
    assert {"No change", "ARIMA"} <= {s["model"] for s in found["scores"]} and found["enough"]
    assert [f["week"] for f in found["future"]] == [str(date(2026, 2, 23) + timedelta(weeks=n)) for n in range(4)]
    assert all(f["low"] <= f["forecast"] <= f["high"] for f in found["future"])


def test_too_little_history_is_said_plainly():
    assert a.manager.post("/place/forecast", json={"weeks": WEEKS[:15]}).status_code == 422
    assert a.manager.post("/place/forecast", json={"weeks": WEEKS[:30]}).json()["enough"] is False


def test_a_plan_is_saved_and_a_broken_one_is_refused():
    assert a.manager.put("/place", json=plan()).json() == {"saved": True}
    assert a.manager.get("/place").json() == a.analyst.get("/place").json() == plan()
    for change in [{"staff": 0}, {"role": "robots"}, {"weeks": []}, {"added": {"x": ["<script>"]}}]:
        assert a.manager.put("/place", json=plan(**change)).status_code == 422


def test_patients_get_scores_from_the_hospitals_own_past():
    facts = a.care.post("/patients", json=PATIENTS).json()
    assert facts["current"] == 60 and facts["right"] > 60 and "problem" not in facts
    everyone = a.care.get("/patients").json()
    assert len(everyone) == 60 and everyone[0]["level"] == "high" and everyone[0]["risk"] > everyone[-1]["risk"]
    assert a.care.get(f"/patients/{everyone[0]['patient_id']}").json()["reasons"]


def test_no_scores_without_enough_history_or_a_real_pattern():
    lines = PATIENTS["text"].splitlines()
    assert "Too few" in b.care.post("/patients", json=PATIENTS | {"text": "\n".join(lines[:100] + lines[-60:])}).json()["problem"]
    noise = "\n".join(["patient,left_care,clue"] + [f"{i},{'' if i > 600 else ['yes', 'no'][i * 7919 % 13 % 2]},{i * 104729 % 97}" for i in range(660)])
    assert "no pattern" in b.care.post("/patients", json=PATIENTS | {"text": noise}).json()["problem"]
    given_away = "\n".join(["patient,left_care,exit_form"] + [f"{i},{'' if i > 600 else ['yes', 'no'][i % 2]},{i % 2}" for i in range(660)])
    assert "too good" in b.care.post("/patients", json=PATIENTS | {"text": given_away}).json()["problem"]
    assert b.care.get("/patients").json() == []


def test_personal_details_are_refused():
    answer = a.care.post("/patients", json=PATIENTS | {"text": "patient,full_name,left_care\n1,Test,yes"})
    assert answer.status_code == 422 and "full_name" in answer.json()["detail"]


def test_a_decision_is_saved_and_an_override_needs_a_reason():
    first = a.care.get("/patients").json()[0]["patient_id"]
    assert a.care.post(f"/patients/{first}/decision", json={"choice": "override"}).status_code == 422
    assert a.care.post(f"/patients/{first}/decision", json={"choice": "override", "reason": "Already contacted"}).json() == {"saved": True}
    assert a.care.get("/patients").json()[0]["choice"] == "override"
    assert a.analyst.get("/risk-model").json()["decisions"] == [{"choice": "override", "reason": "Already contacted", "times": 1}]


# ---------- Keys ----------
def test_every_role_only_opens_its_own_addresses():
    allowed = {"/hospitals": [owner], "/team": [a.admin], "/place": [a.manager, a.analyst], "/patients": [a.care], "/risk-model": [a.care, a.analyst]}
    for address, people in allowed.items():
        assert demo.get(address).status_code == 401
        for person in [owner, a.admin, a.manager, a.care, a.analyst]:
            assert person.get(address).status_code == (200 if person in people else 403)
    assert a.analyst.get("/states").status_code == a.care.get("/demo/patients").status_code == 403  # sample data is only for the demo


def test_hospitals_never_see_each_other():
    first = a.care.get("/patients").json()[0]["patient_id"]
    assert b.manager.get("/place").json() is None and b.care.get("/patients").json() == []
    assert b.care.get(f"/patients/{first}").status_code == b.care.post(f"/patients/{first}/decision", json={"choice": "agree"}).status_code == 404
    their_key = a.admin.get("/team").json()["people"][0]["id"]
    assert b.admin.post(f"/team/{their_key}/stop").status_code == 404
    assert "The manager" in str(a.admin.get("/team").json()) and a.manager.get("/me").json()["place"] == NAMES[1]


def test_the_owner_sees_hospitals_but_not_their_numbers():
    mine = {h["name"]: h for h in owner.get("/hospitals").json()}
    assert mine[NAMES[1]]["people"] == 4 and set(mine[NAMES[1]]) == {"id", "name", "paused", "people", "last_seen"}
    assert owner.post("/hospitals", json={"name": NAMES[1]}).status_code == 409


def test_an_admin_cannot_make_a_stronger_key():
    for role in ["owner", "admin"]:
        assert a.admin.post("/team", json={"person": "Me", "role": role}).status_code == 422


def test_a_stopped_key_ends_the_visit_at_once():
    person = with_key(b.invite("care"))
    newest = max(p["id"] for p in b.admin.get("/team").json()["people"])
    b.admin.post(f"/team/{newest}/stop")
    assert person.get("/patients").status_code == 401


def test_a_paused_hospital_is_locked_until_it_is_switched_on():
    here = next(h["id"] for h in owner.get("/hospitals").json() if h["name"] == NAMES[2])
    owner.post(f"/hospitals/{here}/pause", json={"paused": True})
    assert b.manager.get("/place").status_code == 401
    owner.post(f"/hospitals/{here}/pause", json={"paused": False})
    assert b.manager.get("/place").status_code == 200


def test_the_database_never_stores_the_key_itself():
    key = a.invite("care")
    saved = str(run("select * from curavista.keys")) + str(run("select * from curavista.visits"))
    assert len(saved) > 100 and key not in saved and a.care.cookies["curavista_visit"] not in saved


def test_signing_out_ends_the_visit():
    person = with_key(a.invite("care"))
    old = person.cookies["curavista_visit"]
    person.post("/logout")
    assert TestClient(app, cookies={"curavista_visit": old}).get("/patients").status_code == 401


def test_too_many_wrong_keys_are_blocked():
    answers = [demo.post("/login", json={"key": "CURA-AAAA-AAAA-AAAA-AAAA"}).status_code for _ in range(11)]
    wrong.clear()
    assert answers == [401] * 10 + [429]


def test_the_admin_sees_who_did_what():
    found = {(line["person"], line["what"]) for line in a.admin.get("/team").json()["log"]}
    assert {("The manager", "Changed the plan"), ("The care", "Brought in a patient list")} <= found


# ---------- Row-level security: what the database itself allows ----------
def person(client):
    """The hospital, key and role of a signed-in tester."""
    row = run("select v.place_id, key_id, role from curavista.visits v join curavista.keys k on k.id = key_id where token_hash = :hash", hash=scramble(client.cookies["curavista_visit"]))[0]
    return dict(row._mapping)


def test_the_website_uses_a_user_that_must_follow_the_rules():
    me = ask("select current_user as name, rolsuper, rolbypassrls from pg_roles where rolname = current_user")[0]
    assert me == {"name": "curavista_app", "rolsuper": False, "rolbypassrls": False}
    rules = run("select relname, relrowsecurity, relforcerowsecurity from pg_class c join pg_namespace n on n.oid = relnamespace where nspname = 'curavista' and relkind = 'r'")
    assert len(rules) == 9 and all(on and forced for _, on, forced in rules)


def test_every_table_looks_empty_if_nobody_says_who_is_asking():
    for (table,) in run("select tablename from pg_tables where schemaname = 'curavista'"):
        assert run(f"select 1 from curavista.{table} limit 1") or table in ["spare_codes"]
        assert ask(f"select * from curavista.{table}") == []


def test_a_question_without_a_filter_still_shows_only_your_own_hospital():
    care_a, care_b = person(a.care), person(b.care)
    assert {row["place_id"] for row in ask("select place_id from curavista.patients", care_a)} == {care_a["place_id"]}
    assert ask("select * from curavista.patients", care_b) == []
    assert ask("select * from curavista.workspaces where place_id = :other", care_b, other=care_a["place_id"]) == []


def test_nobody_can_write_into_another_hospital():
    other = person(a.care)["place_id"]
    with pytest.raises(Exception, match="row-level security"):
        ask("insert into curavista.patients values (:other, 'X', 1, 'high', '[]')", person(b.care), other=other)
    assert ask("update curavista.patients set risk = 0 where place_id = :other returning 1 as done", person(b.care), other=other) == []
    assert ask("delete from curavista.workspaces where place_id = :other returning 1 as done", person(b.manager), other=other) == []


def test_the_database_stops_an_admin_from_making_a_stronger_key():
    admin = person(a.admin)
    with pytest.raises(Exception, match="row-level security"):
        ask("insert into curavista.keys (key_hash, role, place_id, ends) values ('x', 'owner', :place, now())", admin)


def test_names_are_only_for_the_admin():
    assert "The manager" in str(ask("select * from curavista.people", person(a.admin)))
    for other in [a.manager, a.care, a.analyst, owner, b.admin]:
        assert "The manager" not in str([row for row in ask("select * from curavista.people", person(other)) if row["place_id"] == person(a.admin)["place_id"]])
    assert "The manager" not in str(run("select * from curavista.log")) and "The manager" not in str(run("select * from curavista.workspaces"))


def test_the_forecasting_code_cannot_open_any_hospital_table():
    models = create_engine(engine.url.set(username="curavista_models", password=secure.USERS["curavista_models"]))
    with models.connect() as db:
        assert db.execute(text("select count(*) from weekly_demand")).scalar() > 0
        with pytest.raises(Exception, match="permission denied"):
            db.execute(text("select * from curavista.people"))


# ---------- Two-step sign-in and idle visits ----------
def test_a_key_alone_is_not_enough_for_powerful_roles():
    for strong in [owner, a.admin, a.manager]:
        fresh = TestClient(app)
        assert fresh.post("/login", json={"key": strong.key}).json() == {"needs": "code"}
        assert fresh.get("/me").json()["role"] is None


def test_wrong_and_used_codes_are_refused():
    fresh = TestClient(app)
    assert fresh.post("/login", json={"key": a.admin.key, "code": "000000"}).status_code == 401
    assert fresh.post("/login", json={"key": a.admin.key, "code": a.admin.phone.now()}).status_code in [200, 401]  # 200 only if 30 seconds passed
    assert fresh.post("/login", json={"key": a.admin.key, "code": a.admin.phone.now()}).status_code == 401  # never twice
    wrong.clear()


def test_a_spare_code_works_once_and_then_asks_for_a_new_phone():
    lost = with_key(a.invite("manager"))
    fresh = TestClient(app)
    assert fresh.post("/login", json={"key": lost.key, "code": lost.spare[0]}).json()["role"] == "manager"
    assert fresh.post("/login", json={"key": lost.key, "code": lost.spare[0]}).status_code == 401
    assert fresh.post("/login", json={"key": lost.key}).json()["needs"] == "setup"
    wrong.clear()


def test_guessing_codes_is_blocked_for_the_key_on_every_computer():
    target = with_key(a.invite("manager"))
    answers = [TestClient(app).post("/login", json={"key": target.key, "code": "000000"}, headers={"x-forwarded-for": f"10.0.0.{n}"}).status_code for n in range(11)]
    wrong.clear()
    assert answers == [401] * 10 + [429]


def test_the_phone_secret_is_locked_in_the_database():
    saved = str(run("select phone_secret from curavista.keys"))
    assert a.admin.phone.secret not in saved and a.admin.spare[0] not in str(run("select * from curavista.spare_codes"))


def test_a_visit_ends_after_15_quiet_minutes():
    quiet = with_key(a.invite("care"))
    run("update curavista.visits set seen = now() - interval '14 minutes' where token_hash = :hash", hash=scramble(quiet.cookies["curavista_visit"]))
    assert quiet.get("/patients").status_code == 200  # still in time, and the clock starts again
    run("update curavista.visits set seen = now() - interval '16 minutes' where token_hash = :hash", hash=scramble(quiet.cookies["curavista_visit"]))
    assert quiet.get("/patients").status_code == 401
