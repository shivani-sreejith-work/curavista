"use client";
// Remembers who you are and your plan. With a key, the plan is saved for your hospital. The demo stays in this browser
import { createContext, use, useEffect, useRef, useState, type ReactNode } from "react";
import { ask, type Step, type Who } from "@/lib/api";
import { forecastOwn, type Outlook, type Point } from "@/lib/forecast";
import { isOver, nextWeek, sampleFrom, type Mood, type Place } from "@/lib/plan";
import { sampleWeeks } from "@/lib/sample";
import { go } from "./where";

type Kept = {
  who?: Who; visit: number; signIn: (key: string, code?: string) => Promise<Step>; comeIn: (who: Who) => Promise<void>; signOut: () => Promise<void>;
  place?: Place; start: (place: Place) => void; change: (next: (place: Place) => Place) => void; saving: string;
  forecast: (weeks: Point[]) => Promise<Outlook>;
  mood: Mood; setMood: (mood: Mood) => void;
};
const Memory = createContext<Kept>(null!);
export const useMemory = () => use(Memory);
const store = "curavista.demo";

export function MemoryProvider({ children }: { children: ReactNode }) {
  const [who, setWho] = useState<Who>();
  const [visit, setVisit] = useState(0); // goes up when somebody else comes in
  const [place, setPlace] = useState<Place>();
  const [mood, setMood] = useState<Mood>("forecast");
  const [saving, setSaving] = useState("");
  const waiting = useRef<{ timer: number; place: Place }>(undefined);

  async function enter(next: Who) {
    let found: Place | null = null;
    if (next.role === "manager") found = await ask("/place");
    if (!next.role) {
      try { found = JSON.parse(localStorage.getItem(store) ?? "null"); } catch { /* storage is off */ }
      if (!found || isOver(nextWeek(found))) found = sampleFrom(sampleWeeks); // an old visit would show weeks that are over
    }
    setPlace(found ?? undefined); setSaving(""); setWho(next);
  }
  useEffect(() => { ask("/me").then(enter).catch(() => enter({ role: null, place: null })); }, []);

  async function save() {
    if (!waiting.current) return;
    clearTimeout(waiting.current.timer);
    const { place } = waiting.current;
    waiting.current = undefined;
    await ask("/place", place, "PUT").then(() => { if (!waiting.current) setSaving("Saved"); }, (error) => setSaving(`Not saved. ${error.message}`));
  }
  useEffect(() => { // leaving the page straight after a change? Save it first
    const leave = () => { save(); };
    addEventListener("pagehide", leave);
    return () => removeEventListener("pagehide", leave);
  }, []);
  function start(next: Place) {
    setPlace(next);
    if (who?.role) { // wait until you stop tapping, then save once
      clearTimeout(waiting.current?.timer);
      waiting.current = { place: next, timer: window.setTimeout(save, 500) };
      setSaving("Saving…");
    } else try { localStorage.setItem(store, JSON.stringify(next)); } catch { /* private window: keep it for this visit only */ }
  }
  const change = (next: (place: Place) => Place) => { if (place) start(next(place)); };

  // Methods compete on the past weeks: in the back end with a key, and in this browser for the demo
  const forecast = async (weeks: Point[]): Promise<Outlook> => (who?.role ? ask("/place/forecast", { weeks }) : forecastOwn(weeks)!);

  async function comeIn(next: Who) { await enter(next); setVisit(visit + 1); go(next.role!); }
  // Gives back what is still missing: the 6 numbers from your phone, or a phone to connect. With new spare codes, you see them first
  async function signIn(key: string, code?: string) {
    const answer: Who & Step = await ask("/login", { key, code });
    if (!answer.needs && !answer.spare_codes) await comeIn(answer);
    return answer;
  }
  async function signOut() { await save(); await ask("/logout", {}).catch(() => {}); go("start"); await enter({ role: null, place: null }); setVisit(visit + 1); }

  return <Memory value={{ who, visit, signIn, comeIn, signOut, place, start, change, saving, forecast, mood, setMood }}>{children}</Memory>;
}
