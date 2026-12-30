"use client";
// My place. Set up any hospital, clinic or care home: its name, its team, and a file with past patient numbers
import { useEffect, useState } from "react";
import { openCsv, weekly } from "@/lib/duckdb";
import { NEEDED, tidy, type Point } from "@/lib/forecast";
import { roles, sampleFrom } from "@/lib/plan";
import { sampleWeeks } from "@/lib/sample";
import { Icon } from "../shared/Icon";
import { useMemory } from "../shared/Memory";
import { Says } from "../shared/Says";
import { Go, go } from "../shared/where";

const guess = (columns: string[], words: RegExp) => columns.find((c) => words.test(c)) ?? columns[0];

export function SetUp() {
  const { who, place, start, forecast } = useMemory();
  const mine = place && !place.sample ? place : undefined;
  const [weeks, setWeeks] = useState<Point[]>(mine?.weeks ?? []);
  const [columns, setColumns] = useState<string[]>([]);
  const [pick, setPick] = useState({ date: "", patients: "" });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function open(file?: File) {
    if (!file) return;
    setMessage("Reading…"); setColumns([]); setWeeks([]);
    try {
      const found = await openCsv(file);
      setPick({ date: guess(found, /date|week|day/i), patients: guess(found, /patient|used|occupied|census/i) });
      setColumns(found);
    } catch { setMessage("This file couldn’t be read. Save it as a CSV with column names in the first row."); }
  }
  useEffect(() => {
    if (!columns.length) return;
    let old = false;
    weekly(pick.date, pick.patients).then((found) => {
      if (old) return;
      const usual = Math.max(...found.map((w) => w.days));
      const finished = found.length > 1 && found.at(-1)!.days < usual ? found.slice(0, -1) : found;
      const good = tidy(finished.map((w) => ({ week: w.week, full: w.patients })));
      setWeeks(good.length >= NEEDED ? good : []);
      setMessage(good.length >= 52 ? `${good.length} weeks found` : good.length >= NEEDED ? `${good.length} weeks found. That is enough for a first guess. A full year gives a better forecast.` : `Only ${good.length} finished weeks in a row found. It needs ${NEEDED}.`);
    }, () => { if (!old) setMessage("These columns don’t work together. Please choose others."); });
    return () => { old = true; };
  }, [columns, pick]);

  async function save(form: FormData) {
    if (!weeks.length) return setMessage("Please add a file first.");
    setBusy(true);
    try {
      const outlook = weeks === mine?.weeks ? mine.outlook : await forecast(weeks);
      start({ name: String(form.get("name")), role: String(form.get("role")), staff: Number(form.get("staff")), perStaff: Number(form.get("per")), weeks, outlook, added: {}, away: {}, past: mine?.past ?? [] });
      go("manager-rota");
    } catch (error) { setMessage((error as Error).message); setBusy(false); }
  }
  if (!who?.role) return (
    <Says title="This hospital is made up" text={`${place?.name} has ${place?.staff} ${place?.role} on each shift. To plan your own hospital, clinic or care home, sign in with a manager key`}>
      <div className="row"><Go to="start" className="go"><Icon name="lock" />Sign in with a key</Go><button onClick={() => { start(sampleFrom(sampleWeeks)); go("manager-rota"); }}>Start the demo again</button></div>
    </Says>
  );
  return (
    <>
    <Says title={mine ? "What has changed?" : "Let’s light up your hospital"} text={mine ? "Change your team, or add a newer file" : "Tell me about your team, and add your past patient numbers"} />
    <form className="setup" onSubmit={(e) => { e.preventDefault(); save(new FormData(e.currentTarget)); }}>
      <label>Name of your place<input name="name" required maxLength={40} defaultValue={mine?.name ?? who.place ?? ""} placeholder="Hospital, clinic or care home" /></label>
      <label>Who do you plan?<select name="role" defaultValue={mine?.role}>{roles.map((r) => <option key={r}>{r}</option>)}</select></label>
      <label>How many on each shift?<input name="staff" type="number" required min="1" max="5000" defaultValue={mine?.staff} /></label>
      <label>Patients for each of them<input name="per" type="number" required min="1" max="100" defaultValue={mine?.perStaff ?? 5} /></label>
      <label className="drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); open(e.dataTransfer.files[0]); }}>
        <Icon name="file" size={52} /><b>{weeks.length ? "Change the file" : "Drop your patient numbers here"}</b><span>A CSV with a date and the number of patients. At least {NEEDED} weeks.</span>
        <input type="file" accept=".csv,text/csv" onChange={(e) => { open(e.target.files?.[0]); e.target.value = ""; }} />
      </label>
      {message && <p role="status">{message}</p>}
      {columns.length > 0 && <div className="row">{(["date", "patients"] as const).map((k) => <label key={k}>{k === "date" ? "Date column" : "Patients column"}<select value={pick[k]} onChange={(e) => setPick({ ...pick, [k]: e.target.value })}>{columns.map((c) => <option key={c}>{c}</option>)}</select></label>)}</div>}
      <button className="go" disabled={busy}><Icon name="check" />{busy ? "The methods are competing…" : "Save and see my plan"}</button>
      <small>This needs only totals, never patient records. The file is read on this device, and only the weekly totals are saved. Only people with your hospital’s manager key can see them. Never use a file with names of patients.</small>
      <p><a href="sample_hospital.csv" download>Get an example file</a></p>
    </form>
    </>
  );
}
