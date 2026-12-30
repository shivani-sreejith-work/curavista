# The owner's key, for you. Everything else happens on the website. Run these from the main folder:
#   python step5_back_end/keys.py owner                     a new owner key, if you lost yours. The old one stops
#   python step5_back_end/keys.py delete "City Hospital"    deletes a hospital and everything it saved, for good
import sys

from sqlalchemy import text

sys.path += ["step4_model_choice", "step5_back_end"]
from secure import secure

secure()
from access import make_key  # uses the database's boss, because no website is involved here
from database import engine


def run(sql, name=None):
    with engine.begin() as db:
        found = db.execute(text(sql), {"name": name})
        return found.scalar() if found.returns_rows else None


action, name = (sys.argv[1:] + ["", ""])[:2]
run("insert into curavista.places (name) values ('Curavista') on conflict do nothing")
if action == "owner" or (action == "first" and not run("select 1 from curavista.keys where role = 'owner' and not stopped and ends > now()")):
    run("update curavista.keys set stopped = true where role = 'owner'")
    key, _ = make_key(run("select id from curavista.places where name = 'Curavista'"), "owner")
    print(f"\n  Your owner key:  {key}\n  Copy it now and keep it safe. It is shown only once.\n")
elif action == "delete" and name and name != "Curavista":
    print("Deleted" if run("delete from curavista.places where name = :name returning id", name) else "There is no hospital with this name")
elif action == "test" and name.startswith("Website test"):  # a hospital for the website's own tests
    run("delete from curavista.places where name = :name", name)
    print(make_key(run("insert into curavista.places (name) values (:name) returning id", name), "admin")[0])
elif action != "first":
    print('Use:  owner   or   delete "City Hospital"')
