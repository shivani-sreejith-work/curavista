"use client";
// Why the forecast changes: a staircase from now to the forecast, with one step for each clue
import { useAnswer, type Reasons as Answer, type StateNow } from "@/lib/api";
import { percent, signed } from "@/lib/format";

export function Reasons({ state }: { state: StateNow }) {
  const { data } = useAnswer<Answer>(`/why/${state.place}`);
  if (!data) return null;
  let at = state.now;
  const end = state.forecast;
  const steps = data.reasons.map(({ reason, points }) => ({ reason, points, from: at, to: (at += points) }));
  const levels = steps.flatMap((s) => [s.from, s.to]);
  const lowest = Math.min(...levels) - 0.3, room = Math.max(...levels) + 0.3 - lowest;
  const left = (value: number) => `${((value - lowest) / room) * 100}%`;
  return (
    <ol className="stairs">
      <li><span>Now</span><span className="track"><i className="mark" style={{ left: left(state.now) }} /></span><b>{percent(state.now)}</b></li>
      {steps.map(({ reason, points, from, to }) => (
        <li key={reason}>
          <span>{reason}</span>
          <span className="track"><i className={points < 0 ? "fall" : "climb"} style={{ left: left(Math.min(from, to)), width: `${(Math.abs(points) / room) * 100}%` }} /></span>
          <b>{signed(points)}</b>
        </li>
      ))}
      <li><span>Forecast</span><span className="track"><i className="mark" style={{ left: left(end) }} /></span><b>{percent(end)}</b></li>
    </ol>
  );
}
