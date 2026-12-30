"use client";
// The finished plan on paper: print it, download it, or copy it into a message
import { useState } from "react";
import { day, saveCsv } from "@/lib/format";
import { planText, type Week } from "@/lib/plan";
import { useMemory } from "../shared/Memory";

export function PlanPaper({ weeks }: { weeks: Week[] }) {
  const { place } = useMemory();
  const [copied, setCopied] = useState("");
  if (!place) return null;
  const rows = planText(place, weeks);
  const text = [`Staff plan for ${place.name}`, ...rows.map((r) => `Week of ${day(r.week)}: ${r.planned} ${place.role} on each shift (${r.how})`)].join("\n");
  const copy = () => navigator.clipboard.writeText(text).then(() => setCopied("Copied. Paste it into an email or a chat."), () => setCopied("Copying is blocked here. Use Download instead."));
  const download = () => saveCsv("staff_plan.csv", [["week", "patients", "needed", "planned", "how"], ...rows.map((r) => [r.week, r.patients, r.needed, r.planned, r.how])]);
  return (
    <>
      <p><b>{place.name}</b>{place.sample && " (sample, made up)"}</p>
      <table>
        <thead><tr><th>Week of</th><th>Patients</th><th>{place.role}</th><th>How</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.week}><td>{day(r.week)}</td><td>{r.patients}</td><td><b>{r.planned}</b>{r.short > 0 && `, ${r.short} short`}</td><td>{r.how}</td></tr>)}</tbody>
      </table>
      <div className="row no-print"><button className="go saves" onClick={download}>Download</button><button onClick={copy}>Copy as text</button><button className="saves" onClick={() => print()}>Print</button></div>
      {copied && <p role="status">{copied}</p>}
      <small>For each shift, with {place.perStaff} patients for each person. This is advice for planning. Check it with your team before you use it.</small>
    </>
  );
}
