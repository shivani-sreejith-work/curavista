"use client";
// One floor is one week. Closed, it shows who is there. Open, you can fill its empty places
import { useState } from "react";
import { day, whole } from "@/lib/format";
import { reasonsOwn } from "@/lib/forecast";
import { add, board, count, fix, one, remove, setAway, type Source, type Week } from "@/lib/plan";
import { Figure } from "../shared/Figure";
import { Icon, type IconName } from "../shared/Icon";
import { useMemory } from "../shared/Memory";
import { TimeChart } from "../shared/TimeChart";

type Kind = "extra" | "move" | "temp";
const kindOf = (s: Source): Kind => (typeof s === "object" ? "move" : s);

export function Floor({ week: w, open, pick }: { week: Week; open: boolean; pick: () => void }) {
  const { place } = useMemory();
  const each = Math.ceil(Math.max(w.need, w.have) / 60); // in a big hospital, one figure stands for a few people
  const crowd = Array.from({ length: Math.ceil(Math.max(w.need, w.have) / each) }, (_, i) => i * each);
  return (
    <section className={`floor${w.short ? "" : " covered"}${open ? " open" : ""}`}>
      <button className="plate" onClick={pick} aria-expanded={open}>
        <b>{day(w.week)}</b><span>{whole(w.patients)} patients</span>
      </button>
      <button className="room" onClick={pick} tabIndex={-1} aria-hidden="true">
        {crowd.map((i) => <Figure key={i} kind={i < w.base ? "team" : i < w.have ? kindOf(w.added[i - w.base]) : "missing"} />)}
      </button>
      <p className="status">{w.short ? <><b>{w.short}</b> short</> : w.spare ? <><b>{w.spare}</b> spare</> : <><Icon name="check" size={30} />Covered</>}</p>
      {open && place && <Desk key={w.week} week={w} />}
    </section>
  );
}

function Desk({ week: w }: { week: Week }) {
  const { place, change, mood } = useMemory();
  const [kind, setKind] = useState<Kind>("extra");
  const [why, setWhy] = useState(false);
  if (!place) return null;
  const tools: [Kind, string, IconName][] = [["extra", "Extra shift", "extra"], ["move", "From a quiet week", "move"], ["temp", "Temporary", "temp"]];
  const spare = board(place, mood).find((other) => other.week !== w.week && other.spare)?.week;
  const using = kind === "move" && !spare ? "extra" : kind;
  const fill = () => change((p) => add(p, w.week, [using === "move" ? { from: spare! } : using]));
  return (
    <div className="desk">
      <div className="slots" aria-label="Empty places">
        {w.added.map((s, i) => <button key={i} className="slot" onClick={() => change((p) => remove(p, w.week, i))} aria-label="Take this person off again"><Figure kind={kindOf(s)} /></button>)}
        {Array.from({ length: Math.min(w.short, 24) }, (_, i) => <button key={`empty${i}`} className="slot" onClick={fill} aria-label={`Add one ${one(place.role)}`}><Figure kind="missing" /></button>)}
        {!w.short && !w.added.length && <p>Your usual team is enough.</p>}
        {w.short > 24 && <p>and {w.short - 24} more</p>}
      </div>
      {w.short > 0 && (
        <div className="row">
          <span>Fill with</span>
          <div className="switch" role="group" aria-label="Fill with">
            {tools.map(([value, name, icon]) => <button key={value} className={value} disabled={value === "move" && !spare} aria-pressed={using === value} onClick={() => setKind(value)}><Icon name={icon} />{name}</button>)}
          </div>
          <button className="go" onClick={() => change((p) => fix(p, w.week, mood))}><Icon name="fix" />Fix this week</button>
        </div>
      )}
      <div className="row quiet">
        <span className="stepper"><Icon name="away" />Away on leave
          <button aria-label="One fewer away" disabled={!w.away} onClick={() => change((p) => setAway(p, w.week, w.away - 1))}>−</button><b>{w.away}</b>
          <button aria-label="One more away" onClick={() => change((p) => setAway(p, w.week, w.away + 1))}>+</button>
        </span>
        <span>Needs {count(w.need, place.role)} on each shift</span>
        <button className="bare" aria-expanded={why} onClick={() => setWhy(!why)}><Icon name="why" />Why {w.patients} patients?</button>
      </div>
      {why && (
        <div className="split">
          <TimeChart unit="" rows={[...place.weeks.slice(-26).map((x, i) => ({ week: x.week, past: x.full, ...(i === 25 && { next: x.full, range: [x.full, x.full] as [number, number] }) })), ...place.outlook.future.map((x) => ({ week: x.week, next: x.forecast, range: [x.low, x.high] as [number, number] }))]} />
          <ul className="list">{reasonsOwn(place.weeks, place.outlook).map((r) => <li key={r}>{r}</li>)}</ul>
        </div>
      )}
    </div>
  );
}
