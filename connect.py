# Where is the database? On your laptop it is always the same place. In Docker, DATABASE_URL says where
import os
import subprocess

URL = os.getenv("DATABASE_URL", "postgresql+psycopg2://careplan:careplan@localhost:5433/careplan")


def start_database():
    if "DATABASE_URL" not in os.environ:
        subprocess.run(["docker", "compose", "up", "-d", "--wait"], check=True)
