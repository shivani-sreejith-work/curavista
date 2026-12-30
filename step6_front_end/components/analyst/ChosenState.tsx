"use client";
// Remembers which state you chose, for all the analyst pages
import { createContext, use, useState, type ReactNode } from "react";
import { useAnswer, type StateNow } from "@/lib/api";
import { nameOf, states } from "@/lib/states";

const Chosen = createContext<{ place: string; choose: (place: string) => void }>({ place: "MN", choose: () => {} });
export const useChosen = () => use(Chosen);

export function ChosenProvider({ children }: { children: ReactNode }) {
  const [place, choose] = useState("MN");
  return <Chosen value={{ place, choose }}>{children}</Chosen>;
}

export function StateTitle() {
  const { place, choose } = useChosen();
  return (
    <select className="place-title" aria-label="Choose a state" value={place} onChange={(e) => choose(e.target.value)}>
      {Object.entries(states).map(([code, [name]]) => <option key={code} value={code}>{name}</option>)}
    </select>
  );
}

// Some states suddenly report many more or fewer beds. Then a rise or fall may not be real
export function ReportingWarning() {
  const { place } = useChosen();
  const { data } = useAnswer<StateNow[]>("/states");
  if (!data?.find((s) => s.place === place)?.check_first) return null;
  return <p className="alert">Be careful with this forecast. The hospitals reporting in {nameOf(place)} changed in the past 6 months, so part of the rise or fall may not be real.</p>;
}
