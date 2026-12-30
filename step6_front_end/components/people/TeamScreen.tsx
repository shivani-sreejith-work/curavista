"use client";
// The hospital admin's screen: give your people their keys, and see how far your hospital is
import { useState } from "react";
import { ask, useAnswer, type Role, type Team } from "@/lib/api";
import { day } from "@/lib/format";
import { Icon, type IconName } from "../shared/Icon";
import { Says } from "../shared/Says";
import { KeyCard } from "./KeyCard";

const jobs: [Role, string, string, IconName][] = [["manager", "Manager", "Plans the staff", "rota"], ["care", "Care team", "Calls the patients", "care"], ["analyst", "Analyst", "Checks the forecast", "analyst"]];

export function TeamScreen() {
  const { data, mutate } = useAnswer<Team>("/team");
  const [role, setRole] = useState<Role>();
  const [made, setMade] = useState<{ name: string; value: string }>();
  const [problem, setProblem] = useState("");
  if (!data) return null;
  const has = (job: Role) => data.people.some((p) => p.role === job && !p.stopped);
  const missing = jobs.find(([job]) => !has(job));
  const picked = role ?? missing?.[0] ?? "manager";
  const steps: [string, boolean][] = [["Manager has a key", has("manager")], ["Patient numbers added", data.has_numbers], ["Care team has a key", has("care")], ["Patient list added", data.has_patients]];

  async function invite(form: HTMLFormElement) {
    const person = String(new FormData(form).get("person"));
    setProblem("");
    try { setMade({ name: person, value: (await ask("/team", { person, role: picked })).key }); form.reset(); setRole(undefined); await mutate(); }
    catch (error) { setProblem((error as Error).message); }
  }
  const stop = (id: number) => ask(`/team/${id}/stop`, {}).then(() => mutate(), (error) => setProblem(error.message));
  return (
    <>
      <Says happy={!missing} title={missing ? `Give your ${missing[1].toLowerCase()} a key` : "Your team is ready"} text={missing ? "Write a name, choose the job, and hand over the key" : "Everyone can open their own screen now. You can add more people any time"} />
      <ol className="steps">{steps.map(([name, ready]) => <li key={name} className={ready ? "ready" : ""}><Icon name={ready ? "check" : "target"} />{name}</li>)}</ol>
      <form className="invite paper" onSubmit={(e) => { e.preventDefault(); invite(e.currentTarget); }}>
        <div className="jobs" role="group" aria-label="Job">{jobs.map(([job, name, text, icon]) => <button type="button" key={job} aria-pressed={job === picked} onClick={() => setRole(job)}><Icon name={icon} size={36} /><b>{name}</b><span>{text}</span></button>)}</div>
        <div className="row"><input name="person" aria-label="Who is it for?" placeholder="Who is it for? Such as Ward 3" required maxLength={40} /><button className="go"><Icon name="lock" />Make the key</button></div>
        {problem && <p role="alert">{problem}</p>}
      </form>
      {data.people.length > 0 && <ul className="calls">{data.people.map((p) => <li key={p.id} className={p.stopped ? "paused" : ""}><Icon name={jobs.find(([job]) => job === p.role)![3]} /><b>{p.person}</b><span>{p.stopped ? "Stopped" : p.last_seen ? `Last seen ${day(p.last_seen)}` : "Not used yet"}</span>{!p.stopped && <button onClick={() => stop(p.id)}>Stop key</button>}</li>)}</ul>}
      {data.log.length > 0 && <details><summary>What happened lately</summary><ul className="list">{data.log.map((l, i) => <li key={i}><span>{l.person}: {l.what}</span><small>{new Date(l.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</small></li>)}</ul></details>}
      {made && <KeyCard name={made.name} value={made.value} close={() => setMade(undefined)} />}
    </>
  );
}
