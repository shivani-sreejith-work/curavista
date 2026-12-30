# Saves the answers of the back end for the online demo. Start the website first, then run this from the main folder:
#   python step6_front_end/demo/snapshot.py
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import quote
from urllib.request import urlopen

sys.path += ["step4_model_choice", "step5_back_end"]
import own_risk
from champion import load

folder = Path("step6_front_end/demo/data")


def tidy(value):
    """Two decimals are enough, and keep the files small."""
    if isinstance(value, dict):
        return {k: tidy(v) for k, v in value.items()}
    return [tidy(v) for v in value] if isinstance(value, list) else round(value, 2) if isinstance(value, float) else value


def get(address):
    return tidy(json.load(urlopen("http://127.0.0.1:8000" + address)))


def save(name, addresses):
    with ThreadPoolExecutor(6) as pool:
        rows = pool.map(lambda a: json.dumps([a, get(a)], separators=(",", ":")), addresses)
        (folder / f"{name}.json").write_text("[\n" + ",\n".join(rows) + "\n]")


states = [s["place"] for s in get("/states")]
save("main", ["/states", "/history", "/past", "/models", "/experiments", "/demo/patients"]
     + [f"/forecast/{s}?past_weeks=26" for s in states] + [f"/why/{s}" for s in states])
save("patients", [f"/demo/patients/{p['patient_id']}" for p in get("/demo/patients")])
save("past", [f"/past/{s}?date={d['date']}" for s in states for d in get("/past")])
save("notes", ["/demo/notes?limit=20&question=" + quote(q) for q in ["who needs a ride", "confused by charges", "wants a second opinion"]])

# The risk model is a short sum (logistic regression), so the browser can work it out with these weights
scale, model = load("patient_risk")[0]
weights = model.coef_[0] / scale.scale_
file = Path("step6_front_end/public/sample_patients.csv").read_text()
facts, people = own_risk.learn(file, "patient", "left_care")
(folder / "example.json").write_text(json.dumps({
    "risk": {"weights": dict(zip(scale.feature_names_in_, weights.tolist())), "base": float(model.intercept_[0] - weights @ scale.mean_)},
    "facts": facts, "people": tidy(people), "file": file}))
