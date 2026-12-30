// One result: the dot is the measured change, and the bar is where the true change likely is
import type { Effect } from "@/lib/api";
import { signed } from "@/lib/format";

const left = (value: number) => `${((value + 18) / 28) * 100}%`; // the scale goes from -18 to +10 points

export function EffectRow({ name, text, change, low, high }: Effect & { name: string; text: string }) {
  const clear = low > 0 || high < 0; // if the bar touches zero, we can't be sure there is any effect
  return (
    <li className={clear ? "effect clear" : "effect"}>
      <span>{name}<br /><small>{text}</small></span>
      <span className="track" role="img" aria-label={`Change ${signed(change)} points, likely between ${signed(low)} and ${signed(high)}`}>
        <i className="zero" style={{ left: left(0) }} />
        <i className="range" style={{ left: left(low), width: `${((high - low) / 28) * 100}%` }} />
        <i className="dot" style={{ left: left(change) }} />
      </span>
      <b>{signed(change)}</b>
    </li>
  );
}
