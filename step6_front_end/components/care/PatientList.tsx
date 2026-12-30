"use client";
// Bring in your hospital's patient list. The models learn from past patients, then score the ones still in care
import { useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { ask, useAnswer, type RiskFacts, type RiskModel } from "@/lib/api";
import { Icon } from "../shared/Icon";
import { Says } from "../shared/Says";
import { go } from "../shared/where";

const guess = (columns: string[], words: RegExp, other: number) => columns.find((c) => words.test(c)) ?? columns[other] ?? columns[0];

export function NoList() {
  const { data } = useAnswer<RiskModel>("/risk-model");
  return <Says title={data?.facts?.problem ? "I can’t score your patients yet" : "Bring in your patients"} text={data?.facts?.problem ?? "I learn from past patients, and then show who may drop out of care"}><button className="go" onClick={() => go("care-list")}><Icon name="file" />Add a patient list</button></Says>;
}

export function PatientList() {
  const { data } = useSWR<RiskModel>("/risk-model", ask);
  const [file, setFile] = useState<{ text: string; columns: string[]; patient: string; left: string }>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const { mutate } = useSWRConfig();
  const facts = data?.facts;

  async function open(chosen?: File) {
    if (!chosen) return;
    const text = (await chosen.text()).replace(/^\uFEFF/, ""), columns = text.split(/\r?\n/, 1)[0].split(",").map((c) => c.replace(/^"|"$/g, ""));
    setMessage("");
    setFile({ text, columns, patient: guess(columns, /patient|id$/i, 0), left: guess(columns, /left|drop|outcome/i, columns.length - 1) });
  }
  async function learn() {
    setBusy(true); setMessage("");
    try {
      const { text, patient, left } = file!;
      const found: RiskFacts = await ask("/patients", { text, patient, left });
      await mutate(() => true, undefined, { revalidate: true });
      if (found.problem) setMessage(found.problem); else go("care-queue");
    } catch (error) { setMessage((error as Error).message); }
    setBusy(false);
  }
  return (
    <>
      <Says title={facts ? facts.problem ? "I can’t score your patients yet" : `${facts.current} patients are in your queue` : "Bring in your patients"}
        text={facts ? facts.problem ?? "Add a newer file any time. I learn again from the start" : "I learn from patients who left or stayed, and then look at who is still in care"} />
      <p className="alert"><b>Don’t use real patient details yet.</b> This version is for trying out, with made-up patients. Even then, use codes instead of names.</p>
      <div className="setup">
        <label className="drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); open(e.dataTransfer.files[0]); }}>
          <Icon name="file" size={52} /><b>{file ? "Choose another file" : "Drop your patient list here"}</b><span>A CSV with one row for each patient, and a column that says who left care. Leave it empty for patients who are still in care.</span>
          <input type="file" accept=".csv,text/csv" onChange={(e) => { open(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        {file && <div className="row">{(["patient", "left"] as const).map((k) => <label key={k}>{k === "patient" ? "Patient number" : "Who left care?"}<select value={file[k]} onChange={(e) => setFile({ ...file, [k]: e.target.value })}>{file.columns.map((c) => <option key={c}>{c}</option>)}</select></label>)}</div>}
        {file && <button className="go" disabled={busy} onClick={learn}><Icon name="fix" />{busy ? "Learning from your past patients…" : "Learn from this file"}</button>}
        {message && <p role="status">{message}</p>}
        <p><a href="sample_patients.csv" download>Get an example file</a></p>
        <small>It needs at least 200 past patients, with 40 who left and 40 who stayed. The file isn’t kept, only the scores and the reasons.</small>
      </div>
    </>
  );
}
