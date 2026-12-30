"use client";
// The weekly check-in: enter what really happened, see how the plan did, and get a fresh forecast
import { useState } from "react";
import { day } from "@/lib/format";
import { board, checkIn, count, isOver, nextWeek, withWeek, type Past } from "@/lib/plan";
import { Drawer } from "../shared/Drawer";
import { Icon } from "../shared/Icon";
import { useMemory } from "../shared/Memory";

export function CheckIn() {
  const { place, start, forecast } = useMemory();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<Past>();
  const [problem, setProblem] = useState("");
  if (!place) return null;
  const week = nextWeek(place), reveal = place.coming?.[0]?.full;
  if (!done && !open && !(place.sample ? reveal !== undefined : isOver(week))) return null;
  async function save(was: number) {
    setProblem("One moment…");
    try {
      const after = checkIn(place!, was, await forecast(withWeek(place!, was)));
      start(after); setDone(after.past[0]); setProblem("");
    } catch (error) { setProblem((error as Error).message); }
  }
  return (
    <>
      <button className="notice" onClick={() => { setDone(undefined); setOpen(true); }}>
        <Icon name="past" /><span>{place.sample ? <>Sample: jump ahead and see how the week of <b>{day(week)}</b> went</> : <>The week of <b>{day(week)}</b> is over. How did it go?</>}</span><Icon name="skip" />
      </button>
      {open && (
        <Drawer title={done ? `The week of ${day(done.week)}` : `How was the week of ${day(week)}?`} close={() => { setOpen(false); setDone(undefined); }}>
          {done ? <Result past={done} role={place.role} /> : place.sample ? (
            <><p>You planned {count(board(place)[0].have, place.role)} on each shift.</p><button className="go" onClick={() => save(reveal!)}>See what happened</button></>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); save(Number(new FormData(e.currentTarget).get("patients"))); }}>
              <label>Patients at one time, on average<input name="patients" type="number" min="0" max="100000" required autoFocus /></label>
              <button className="go">Save</button>
            </form>
          )}
          {problem && <p role="status">{problem}</p>}
        </Drawer>
      )}
    </>
  );
}

function Result({ past: p, role }: { past: Past; role: string }) {
  const short = Math.max(0, p.needed - p.had);
  const inside = p.was >= p.low && p.was <= p.high;
  const [from, to] = [Math.min(p.low, p.was) - 4, Math.max(p.high, p.was) + 4];
  const at = (value: number) => `${((value - from) / (to - from)) * 100}%`;
  return (
    <div aria-live="polite">
      <p className="big">{short ? `${short} short in the end` : "You had enough people"}</p>
      <div className="ruler" role="img" aria-label={`We said ${p.low} to ${p.high}. It was ${p.was}`}>
        <i className="span" style={{ left: at(p.low), right: `${100 - parseFloat(at(p.high))}%` }} /><i className="pin" style={{ left: at(p.was) }} /><b style={{ left: at(p.was) }}>{p.was}</b>
      </div>
      <p>We said {p.said} patients, between {p.low} and {p.high}. It was {p.was}{inside ? ", so the forecast held." : ", so the forecast missed."}</p>
      <p>You planned {p.had} {role} and needed {p.needed}.</p>
    </div>
  );
}
