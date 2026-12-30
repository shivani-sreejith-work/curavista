"use client";
// Nobody at the computer for 15 minutes? Then you are signed out. The last minute shows a warning
import { useEffect, useRef, useState } from "react";
import { ask } from "@/lib/api";
import { useMemory } from "./Memory";
import { Mira } from "./Says";

const LIMIT = 15 * 60, WARNING = 60; // seconds. The back end uses the same limit (IDLE in access.py)

export function Idle() {
  const { signOut } = useMemory();
  const [left, setLeft] = useState(LIMIT);
  const active = useRef(Date.now()), told = useRef(Date.now());
  useEffect(() => {
    const busy = () => { if (Date.now() - active.current < (LIMIT - WARNING) * 1000) active.current = Date.now(); };
    const signs = ["pointerdown", "pointermove", "keydown", "scroll"];
    signs.forEach((s) => addEventListener(s, busy, { passive: true }));
    const clock = setInterval(() => {
      const quiet = Math.round((Date.now() - active.current) / 1000);
      setLeft(LIMIT - quiet);
      if (quiet >= LIMIT) { clearInterval(clock); signOut(); }
      else if (active.current > told.current && Date.now() - told.current > 60_000) { told.current = Date.now(); ask("/me"); } // tell the back end you are still here
    }, 1000);
    return () => { clearInterval(clock); signs.forEach((s) => removeEventListener(s, busy)); };
  }, []);
  if (left > WARNING) return null;
  return (
    <div className="idle" role="alertdialog" aria-label="Are you still there?">
      <Mira />
      <div><b>Are you still there?</b><p>I’ll lock the door in {Math.max(0, left)} seconds.</p>
        <button className="go" autoFocus onClick={() => { active.current = told.current = Date.now(); setLeft(LIMIT); ask("/me"); }}>I’m here</button></div>
    </div>
  );
}
