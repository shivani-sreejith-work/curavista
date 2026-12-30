"use client";
// Everyone your team wants to call, highest risk first
import { useState } from "react";
import { saveCsv } from "@/lib/format";
import { Drawer } from "../shared/Drawer";
import { Icon } from "../shared/Icon";
import { Says } from "../shared/Says";
import { go } from "../shared/where";
import { PatientChart } from "./PatientChart";
import { useQueue } from "./useQueue";

export function CallList() {
  const { patients } = useQueue();
  const [open, setOpen] = useState<string>();
  if (!patients) return null;
  const calls = patients.filter((p) => p.choice === "agree");
  if (!calls.length) return <Says title="Nobody to call yet" text="Work through the queue first. Everyone you choose appears here"><button className="go" onClick={() => go("care-queue")}><Icon name="care" />Go to the queue</button></Says>;
  return (
    <>
      <Says happy title={`${calls.length} to call`} text="Tap a name to read the chart before you call. This app doesn’t call or message anyone">
        <button className="go saves" onClick={() => saveCsv("call_list.csv", [["patient", "risk", "why"], ...calls.map((p) => [p.patient_id, Math.round(p.risk), p.main_reason])])}><Icon name="send" />Download</button></Says>
      <ul className="calls">{calls.map((p) => <li key={p.patient_id}><button onClick={() => setOpen(p.patient_id)}><Icon name="call" /><b>Patient {p.patient_id}</b><span>{p.main_reason}</span><b>{Math.round(p.risk)}%</b></button></li>)}</ul>
      {open && <Drawer title="Before you call" close={() => setOpen(undefined)}><PatientChart id={open} /></Drawer>}
    </>
  );
}
