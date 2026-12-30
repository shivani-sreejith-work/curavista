# Asks the database a question. Every part of the back end uses this
from champion import engine
from fastapi import HTTPException
from sqlalchemy import text


def ask(sql, who=None, secret=None, **values):
    """Run a SQL question. Values are sent separately, so nobody can sneak in their own SQL.
    "who" is the person asking. The database uses it to decide which rows they may see (see security.sql)."""
    who = who or {}
    with engine.begin() as db:
        db.execute(text("""select set_config('my.place', :place, true), set_config('my.key', :key, true),
                                  set_config('my.role', :role, true), set_config('my.secret', :secret, true)"""),
                   {"place": str(who.get("place_id", "")), "key": str(who.get("key_id", "")), "role": who.get("role", ""), "secret": secret or ""})
        found = db.execute(text(sql), {"place": who.get("place_id"), **values})
        return [dict(row) for row in found.mappings()] if found.returns_rows else []


def ask_one(sql, who=None, **values):
    rows = ask(sql, who, **values)
    if not rows:
        raise HTTPException(404, "Not found")
    return rows[0]
