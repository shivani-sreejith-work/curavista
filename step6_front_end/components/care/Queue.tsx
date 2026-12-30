"use client";
// The care team's screen: a waiting room with ten patients who may drop out of care. Decide about each one, and it empties
import { useState } from "react";
import { Icon } from "../shared/Icon";
import { useMemory } from "../shared/Memory";
import { Says } from "../shared/Says";
import { go } from "../shared/where";
import { NoList } from "./PatientList";
import { PatientChart } from "./PatientChart";
import { useQueue } from "./useQueue";
import { WaitingRoom } from "./WaitingRoom";

const reasons = ["Already contacted", "I know this patient", "Needs something else", "The details are wrong"];

export function Queue() {
  const { patients, error, decide } = useQueue();
  const { who } = useMemory();
  const [today, setToday] = useState<string[]>();
  const [picked, setPicked] = useState<string>();
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState("");
  if (error) return <section className="empty"><h1>The queue didn’t load</h1><p>Please try again in a minute.</p></section>;
  if (!patients) return null;
  if (!patients.length) return <NoList />;
  const nextTen = () => patients.filter((p) => p.level === "high" && !p.choice).slice(0, 10).map((p) => p.patient_id);
  if (!today) { setToday(nextTen()); return null; }
  const room = today.map((id) => patients.find((p) => p.patient_id === id)!);
  const left = room.filter((p) => !p.choice);
  const now = left.find((p) => p.patient_id === picked) ?? left[0];
  const calls = room.filter((p) => p.choice === "agree").length;

  async function choose(choice: "agree" | "override", reason?: string) {
    setProblem("");
    try { await decide(now.patient_id, choice, reason); setAsking(false); setPicked(undefined); }
    catch (e) { setProblem((e as Error).message); }
  }
  return (
    <>
      <Says happy={!left.length} title={left.length ? `${left.length} ${left.length === 1 ? "patient" : "patients"} may need a call` : "The waiting room is empty"}
        text={left.length ? "They may stop coming to their care. This doesn’t say who is sickest or who to treat first" : `${calls} on your call list. Now it is time to call`}>
        {!who?.role && <span className="tag">Made-up patients, with codes instead of names</span>}
      </Says>
      <WaitingRoom room={room} now={now?.patient_id} pick={(id) => { setPicked(id); setAsking(false); }} />
      {now ? (
        <article className="clipboard paper" key={now.patient_id}>
          <PatientChart id={now.patient_id} />
          {asking ? (
            <div className="row" role="group" aria-label="Why not?">{reasons.map((r) => <button key={r} onClick={() => choose("override", r)}>{r}</button>)}<button className="bare" onClick={() => setAsking(false)}>Back</button></div>
          ) : (
            <div className="row"><button className="go" onClick={() => choose("agree")}><Icon name="call" />Add to call list</button><button onClick={() => setAsking(true)}>Not now</button></div>
          )}
          {problem && <p role="alert">{problem}</p>}
        </article>
      ) : (
        <div className="row done"><button className="go" onClick={() => go("care-calls")}><Icon name="call" />Open the call list</button><button onClick={() => setToday(nextTen())}>Bring in 10 more</button></div>
      )}
    </>
  );
}
