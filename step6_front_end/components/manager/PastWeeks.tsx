"use client";
// Past weeks: did the forecast hold, and did you have enough people?
import { day } from "@/lib/format";
import type { Past } from "@/lib/plan";
import { Icon } from "../shared/Icon";
import { Says } from "../shared/Says";
import { useMemory } from "../shared/Memory";
import { CheckIn } from "./CheckIn";
import { SetUp } from "./SetUp";

const covered = (p: Past) => p.had >= p.needed;

export function PastWeeks() {
  const { place } = useMemory();
  if (!place) return <SetUp />;
  const { past } = place;
  const run = [...past, null].findIndex((p) => !p || !covered(p));
  const held = past.filter((p) => p.was >= p.low && p.was <= p.high).length;
  const lowest = Math.min(...past.flatMap((p) => [p.low, p.was])) - 5, room = Math.max(...past.flatMap((p) => [p.high, p.was])) + 5 - lowest;
  const at = (value: number) => ((value - lowest) / room) * 100;
  return (
    <>
      <Says happy={!past.length || covered(past[0])} title={!past.length ? "No finished weeks yet" : run > 1 ? `${run} weeks in a row with enough people` : run ? "Last week had enough people" : `Last week was ${past[0].needed - past[0].had} short`}
        text={past.length ? `The forecast held in ${held} of ${past.length}. The bar is what we said, and the mark is what happened` : "When a week is over, tell me how it went. Then you see how your plan did"} />
      <CheckIn />
      <ol className="log">
        {past.map((p) => (
          <li key={p.week} className={covered(p) ? "covered" : ""}>
            <b>{day(p.week)}</b>
            <span className="ruler"><i className="span" style={{ left: `${at(p.low)}%`, right: `${100 - at(p.high)}%` }} /><i className="pin" style={{ left: `${at(p.was)}%` }} /></span>
            <span>{p.was} patients</span>
            <span><Icon name={covered(p) ? "check" : "why"} />{covered(p) ? "Enough" : `${p.needed - p.had} short`}</span>
          </li>
        ))}
      </ol>
    </>
  );
}
