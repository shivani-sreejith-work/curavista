"use client";
// Buttons that show one thing at a time, so a page stays calm
import { useState, type ReactNode } from "react";

export function Tabs({ label, views }: { label: string; views: [name: string, view: ReactNode][] }) {
  const [open, setOpen] = useState(0);
  return (
    <>
      <div className="tabs" role="group" aria-label={label}>
        {views.map(([name], i) => <button key={name} aria-pressed={i === open} onClick={() => setOpen(i)}>{name}</button>)}
      </div>
      <div key={open} className="view">{views[open][1]}</div>
    </>
  );
}
