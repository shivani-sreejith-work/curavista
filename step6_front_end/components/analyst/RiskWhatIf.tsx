"use client";
// What if this patient waited less, or got a reminder? Asks the risk model from Step 3b
import { useState } from "react";
import useSWR from "swr";
import { ask } from "@/lib/api";
import { Slider } from "../shared/Slider";

const conditions = ["Asthma", "Cancer", "Diabetes", "Heart disease", "Kidney disease"];

export function RiskWhatIf() {
  const [patient, setPatient] = useState({ wait_days: 30, past_visits: 2, got_reminder: false, matching_advocates: 5, age: 60, condition: "Diabetes" });
  const change = (part: Partial<typeof patient>) => setPatient({ ...patient, ...part });
  const { data } = useSWR<{ risk: number }>(["/demo/risk", patient], ([address, body]: [string, object]) => ask(address, body), { keepPreviousData: true });
  return (
    <div className="split what-if">
      <div>
        This patient’s risk of dropping out is
        <p className="big" aria-live="polite">{data ? `${Math.round(data.risk)}%` : "…"}</p>
        <label className="check"><input type="checkbox" checked={patient.got_reminder} onChange={(e) => change({ got_reminder: e.target.checked })} />Send a reminder</label>
      </div>
      <div>
        <Slider label="Waiting time:" text={`${patient.wait_days} days`} value={patient.wait_days} min={0} max={90} onChange={(wait_days) => change({ wait_days })} />
        <Slider label="Past visits:" text={String(patient.past_visits)} value={patient.past_visits} min={0} max={10} onChange={(past_visits) => change({ past_visits })} />
        <label>Condition <select value={patient.condition} onChange={(e) => change({ condition: e.target.value })}>{conditions.map((c) => <option key={c}>{c}</option>)}</select></label>
      </div>
    </div>
  );
}
