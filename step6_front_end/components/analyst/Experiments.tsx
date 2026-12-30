"use client";
// What two experiments found, and what happens when there was no fair test
import { useAnswer, type Experiments as Results } from "@/lib/api";
import { People } from "./People";
import { EffectRow } from "./EffectRow";

const results: Record<string, string> = {
  "Reminder calls (synthetic)": "Patients who dropped out of care. These patients are made up.",
  "Indomethacin (real trial)": "Patients who got pancreatitis after a procedure, in a real medical trial.",
};
const methods: Record<string, [string, string]> = {
  "Fair test": ["Fair test", "Chosen at random, so trust this one"],
  "Unfair data, simple comparison": ["Unfair data, just compared", "The effect looks too small"],
  "Unfair data, adjusted": ["Unfair data, corrected", "Close to the fair test"],
  "Safety check, fake reminders": ["Fake reminders", "No clear effect, as it should be"],
};

export function Experiments() {
  const { data } = useAnswer<Results>("/experiments");
  return data?.ab_tests.map((t) => (
    <People key={t.test} name={t.test} result={results[t.test] ?? ""} without={t.without} with={t.with} range={`The true drop is likely between ${Math.abs(t.high).toFixed(1)} and ${Math.abs(t.low).toFixed(1)} points.`} />
  ));
}

export function WithoutTest() {
  const { data } = useAnswer<Results>("/experiments");
  return (
    <>
      <p><span className="made-up">Synthetic data</span> Can a correction find the true effect of reminder calls when the data is unfair?</p>
      <ul className="bars">
        {data?.causal.map((c) => <EffectRow key={c.method} {...c} name={methods[c.method]?.[0] ?? c.method} text={methods[c.method]?.[1] ?? ""} />)}
      </ul>
      <small>Change in percentage points. A bar that stays left of the line means the action clearly helped.</small>
    </>
  );
}
