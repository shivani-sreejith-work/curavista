"use client";
// The analyst's screens for a hospital with a key: only its own numbers and its own patients
import { useAnswer, type RiskModel } from "@/lib/api";
import type { Place } from "@/lib/plan";
import { Says } from "../shared/Says";
import { TimeChart } from "../shared/TimeChart";
import { Crowd } from "./People";
import { Target } from "./Target";

export function OwnForecast() {
  const { data: place, isLoading } = useAnswer<Place | null>("/place");
  if (isLoading) return null;
  if (!place) return <Says title="Nothing to check yet" text="Ask your manager to add the patient numbers. Then you see here how good the forecast is" />;
  const { weeks, outlook: o } = place, last = weeks.at(-1)!;
  const better = o.miss < o.noChange;
  return (
    <>
      <Says happy={better} title={better ? `“${o.method}” forecasts best for you` : "Nothing beats a simple guess yet"}
        text={`It missed by ${o.miss.toFixed(1)} patients on average. Guessing no change missed by ${o.noChange.toFixed(1)}`}>
        {!o.enough && <p className="alert">Only {weeks.length} weeks of history. Trust this more once there is a full year.</p>}
      </Says>
      <Target scores={o.scores} used={o.method} note={`Average miss in patients, on ${o.dates} past dates${o.held === null ? "" : " that weren’t used to choose"}. More methods join when there is more history.`} />
      <h2>The next 4 weeks</h2>
      <TimeChart unit="" rows={[...weeks.slice(-52, -1).map((w) => ({ week: w.week, past: w.full })), { week: last.week, past: last.full, next: last.full, range: [last.full, last.full] as [number, number] }, ...o.future.map((w) => ({ week: w.week, next: w.forecast, range: [w.low, w.high] as [number, number] }))]} />
      {o.held !== null && <p>The likely range was right for {Math.round(o.held * 100)}% of the newest test weeks. It aims for 90%.</p>}
    </>
  );
}

export function OwnPatients() {
  const { data } = useAnswer<RiskModel>("/risk-model");
  if (!data) return null;
  const { facts: f, decisions } = data;
  if (!f) return <Says title="No patient list yet" text="Ask your care team to add one. Then you see here if the risk scores can be trusted" />;
  if (f.problem) return <Says title="No scores for these patients" text={f.problem} />;
  return (
    <>
      <Says happy title={`The risk score is right ${f.right} times out of 100`} text="Take one patient who left and one who stayed. Did the one who left have the higher risk? Guessing gets 50" />
      <Crowd title={`right picks, checked on ${f.checked} patients that weren’t used for learning`} share={f.right!} />
      <p>{f.model} won. It learned from {f.finished} past patients, and {f.left} of them left.</p>
      <h2>Does your care team agree?</h2>
      {decisions.length ? <ul className="list">{decisions.map((c) => <li key={c.choice + c.reason}><span>{c.choice === "agree" ? "Added to the call list" : `Not now: ${c.reason}`}</span><b>{c.times}</b></li>)}</ul> : <p>No decisions yet.</p>}
    </>
  );
}
