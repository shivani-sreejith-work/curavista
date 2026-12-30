"use client";
// The map: one tile for each state. A lighter tile means fuller hospitals
import { useAnswer, type StateNow } from "@/lib/api";
import { percent } from "@/lib/format";
import { nameOf, states } from "@/lib/states";
import { useChosen } from "./ChosenState";

const levels = [[65, "under 65%"], [75, "65 to 74"], [80, "75 to 79"], [84, "80 to 83"], [Infinity, "84% or more"]] as const;
export const levelOf = (full: number) => levels.findIndex(([limit]) => Math.round(full) < limit);

export function StateMap() {
  const { place, choose } = useChosen();
  const { data = [] } = useAnswer<StateNow[]>("/states");
  return (
    <div>
      <div className="map">
        {data.map((state) => {
          const [, gridRow, gridColumn] = states[state.place];
          return (
            <button key={state.place} className={`tile level${levelOf(state.forecast)}`} style={{ gridRow, gridColumn }}
              aria-pressed={state.place === place} aria-label={`${nameOf(state.place)}, ${percent(state.forecast)} full in 4 weeks`}
              onClick={() => choose(state.place)}>
              <b>{state.place}{state.check_first && "*"}</b>{Math.round(state.forecast)}
            </button>
          );
        })}
      </div>
      <p className="key">{levels.map(([, text], i) => <span key={text}><i className={`level${i}`} />{text}</span>)}<span>* different hospitals reporting</span></p>
    </div>
  );
}
