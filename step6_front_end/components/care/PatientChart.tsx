"use client";
// One patient on paper: how likely they are to drop out, why, and what would help
import { useAnswer, type PatientDetails } from "@/lib/api";
import { usePatients } from "./useQueue";

export function PatientChart({ id }: { id: string }) {
  const { data: p } = useAnswer<PatientDetails>(`${usePatients()}/${encodeURIComponent(id)}`);
  if (!p || p.patient_id !== id) return <div className="chart" aria-busy="true" />;
  const most = Math.max(...p.reasons.map((r) => Math.abs(r.points)));
  return (
    <div className="chart">
      <div className="chart-top">
        <div><h2>Patient {p.patient_id}</h2>{p.about && <p>{p.about}</p>}</div>
        <p className={`risk ${p.level}`}><b>{Math.round(p.risk)}%</b>{p.level === "high" ? "High risk of dropping out" : "Risk of dropping out"}</p>
      </div>
      {p.note && <p className="note">“{p.note}”</p>}
      <div className="split">
        <div><h3>Why this risk?</h3>
          <ul className="why">{p.reasons.slice(0, 4).map((r) => <li key={r.reason}><span>{r.reason}</span><i className={r.points > 0 ? "raises" : "lowers"} style={{ width: `${(Math.abs(r.points) / most) * 100}%` }} /></li>)}</ul></div>
        {p.helps && <div><h3>What could help?</h3><ul className="helps">{p.helps.map((h) => <li key={h}>{h}</li>)}</ul></div>}
      </div>
    </div>
  );
}
