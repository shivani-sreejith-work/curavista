"use client";
// Go back to a past date and compare the forecast made then with what really happened
import { useState } from "react";
import { useAnswer, type LookBack, type PastScore } from "@/lib/api";
import { fullDay } from "@/lib/format";
import { StateTitle, useChosen } from "./ChosenState";
import { Slider } from "../shared/Slider";
import { TimeChart, type Row } from "../shared/TimeChart";

export function rowsOf(back: LookBack, reveal = true): Row[] {
  const last = back.past.at(-1)!;
  return [
    ...back.past.slice(0, -1).map((w) => ({ week: w.week, past: w.occupancy })),
    { week: last.week, past: last.occupancy, ...(reveal && { next: last.occupancy, real: last.occupancy, range: [last.occupancy, last.occupancy] as [number, number] }) },
    ...(reveal ? back.future.map((w) => ({ week: w.week, next: w.forecast, range: [w.low, w.high] as [number, number], real: w.real })) : []),
  ];
}

export function TimeMachine() {
  const { place } = useChosen();
  const { data: scores = [] } = useAnswer<PastScore[]>("/past");
  const [picked, setPicked] = useState<number>();
  const index = picked ?? scores.length - 1;
  const score = scores[index];
  const { data } = useAnswer<LookBack>(score ? `/past/${place}?date=${score.date}` : null);
  return (
    <section>
      <StateTitle />
      {score && <Slider label="Go back to" text={fullDay(score.date)} value={index} min={0} max={scores.length - 1} onChange={setPicked} />}
      {data && <TimeChart rows={rowsOf(data)} height={300} />}
      {score && <p>Across all states, the model’s forecasts from this date missed by <b>{score.model.toFixed(2)} points</b> on average. Guessing that nothing changes missed by {score.guess.toFixed(2)}{score.model < score.guess ? ", so the model did better." : ", so the model did not help this time."}</p>}
      <small>Each forecast only learned from weeks before its date. The CDC may have corrected some of those numbers later.</small>
    </section>
  );
}
