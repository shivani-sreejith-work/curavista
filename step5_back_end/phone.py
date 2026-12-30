# Two-step sign-in: the 6 numbers from an authenticator app on your phone, such as Google Authenticator
import base64
import hashlib
import secrets
import time
import pyotp
import segno
from cryptography.fernet import Fernet
from database import ask

NEEDED_FOR = ["owner", "admin", "manager"]  # these roles can change a lot, so a key alone is not enough
LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"  # no I, L, O, 0 or 1, because they look alike


def scramble(secret):
    return hashlib.sha256(secret.encode()).hexdigest()


def lock(key):
    """The phone secret is locked with the access key itself. We don't store that key, so a stolen database can't open it."""
    return Fernet(base64.urlsafe_b64encode(hashlib.sha256(f"phone:{key}".encode()).digest()))


def set_up(person, key):
    """First time: a new secret for the phone, as a picture to scan and as letters to type."""
    saved = ask("select phone_secret from curavista.keys where id = :key", person, scramble(key), key=person["key_id"])[0]["phone_secret"]
    secret = lock(key).decrypt(saved).decode() if saved else pyotp.random_base32()
    if not saved:
        ask("update curavista.keys set phone_secret = :locked where id = :key", person, scramble(key), locked=lock(key).encrypt(secret.encode()).decode(), key=person["key_id"])
    link = pyotp.TOTP(secret).provisioning_uri(f"{person['place']} {person['role']}", issuer_name="Curavista")
    return {"needs": "setup", "picture": segno.make(link, error="m").svg_data_uri(scale=5, border=2), "secret": secret}


def right_code(person, key, code):
    """Is this the phone's code right now? Each code works once, and one that is 30 seconds old is still fine."""
    totp = pyotp.TOTP(lock(key).decrypt(person["phone_secret"]).decode())
    for step in [int(time.time()) // 30 - 1, int(time.time()) // 30]:
        if secrets.compare_digest(totp.at(step * 30), code):
            return bool(ask("update curavista.keys set last_code = :step, phone_ready = true where id = :key and last_code < :step returning id",
                            person, scramble(key), step=step, key=person["key_id"]))
    return False


def new_spare_codes(person, key):
    """Five codes for a lost phone. Each one works once."""
    codes = ["-".join("".join(secrets.choice(LETTERS) for _ in range(4)) for _ in range(2)) for _ in range(5)]
    ask("delete from curavista.spare_codes where key_id = :key", person, key=person["key_id"])
    for code in codes:
        ask("insert into curavista.spare_codes values (:hash, :key)", person, hash=scramble(key + code), key=person["key_id"])
    return codes


def used_spare_code(person, key, code):
    """A spare code lets you in, and forgets the lost phone. Next time you connect a new one."""
    if not ask("delete from curavista.spare_codes where code_hash = :hash returning key_id", person, hash=scramble(key + code.upper())):
        return False
    ask("update curavista.keys set phone_secret = null, phone_ready = false where id = :key", person, scramble(key), key=person["key_id"])
    return True
