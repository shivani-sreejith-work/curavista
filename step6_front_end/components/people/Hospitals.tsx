"use client";
// The owner's screen: every hospital that is connected to Curavista
import { useState } from "react";
import { ask, useAnswer, type Hospital } from "@/lib/api";
import { day } from "@/lib/format";
import { Icon } from "../shared/Icon";
import { Says } from "../shared/Says";
import { KeyCard } from "./KeyCard";

export function Hospitals() {
  const { data, mutate } = useAnswer<Hospital[]>("/hospitals");
  const [made, setMade] = useState<{ name: string; value: string }>();
  const [problem, setProblem] = useState("");
  if (!data) return null;
  async function run(work: () => Promise<{ key?: string }>, name: string) {
    setProblem("");
    try { const { key } = await work(); if (key) setMade({ name, value: key }); await mutate(); }
    catch (error) { setProblem((error as Error).message); }
  }
  return (
    <>
      <Says happy={data.length > 0} title={data.length ? `${data.length} ${data.length === 1 ? "hospital" : "hospitals"} connected` : "Connect your first hospital"} text="Add its name, and give the key to the person in charge there. They invite everyone else">
        <form className="row" onSubmit={(e) => { e.preventDefault(); const form = e.currentTarget, name = String(new FormData(form).get("name")); run(() => ask("/hospitals", { name }), name).then(() => form.reset()); }}>
          <input name="name" aria-label="Name of the hospital" placeholder="Name of the hospital" required minLength={2} maxLength={40} /><button className="go"><Icon name="extra" />Connect</button>
        </form>
        {problem && <p role="alert">{problem}</p>}
      </Says>
      <ul className="street-list">
        {data.map((h) => (
          <li key={h.id} className={h.paused ? "paused" : ""}>
            <svg viewBox="0 0 120 90" aria-hidden="true"><path className="wall" d="M10 24h100v66H10z" /><path className="cross" d="M55 4h10v8h8v10h-8v8H55v-8h-8V12h8z" />{[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <path key={i} className={!h.paused && i < h.people * 2 ? "on" : "off"} d={`M${20 + (i % 4) * 22} ${36 + Math.floor(i / 4) * 24}h14v15h-14z`} />)}</svg>
            <div><b>{h.name}</b><span>{h.paused ? "Paused" : `${h.people} ${h.people === 1 ? "key" : "keys"}${h.last_seen ? `, last seen ${day(h.last_seen)}` : ", not opened yet"}`}</span></div>
            <button onClick={() => run(() => ask(`/hospitals/${h.id}/key`, {}), h.name)}>New admin key</button>
            <button onClick={() => run(() => ask(`/hospitals/${h.id}/pause`, { paused: !h.paused }), h.name)}>{h.paused ? "Switch on" : "Pause"}</button>
          </li>
        ))}
      </ul>
      {made && <KeyCard name={made.name} value={made.value} close={() => setMade(undefined)} />}
    </>
  );
}
