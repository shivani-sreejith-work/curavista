# Runs security.sql as the database's own boss, once before every start. The website never gets this power
import os
from pathlib import Path
from sqlalchemy import create_engine
from sqlalchemy.engine import make_url

BOSS = os.getenv("DATABASE_URL", "postgresql+psycopg2://careplan:careplan@localhost:5433/careplan")
# These two passwords only matter on your own laptop. Choose new ones before you put this online
USERS = {"curavista_app": os.getenv("APP_PASSWORD", "app"), "curavista_models": os.getenv("MODELS_PASSWORD", "models")}


def secure():
    """Make the tables, the rules and the two limited users. Gives back the address for the website's user."""
    with create_engine(BOSS).begin() as db:
        cursor = db.connection.cursor()
        cursor.execute(Path("step5_back_end/security.sql").read_text())
        for user, password in USERS.items():
            cursor.execute(f"alter role {user} password %s", [password])
    return make_url(BOSS).set(username="curavista_app", password=USERS["curavista_app"]).render_as_string(hide_password=False)


if __name__ == "__main__":
    secure()
    print("The database rules are on")
