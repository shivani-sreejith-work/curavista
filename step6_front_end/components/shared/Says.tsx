// Mira, the guide. On every screen Mira says one thing: where you are and what to do next
import type { ReactNode } from "react";

type Props = { title: string; text?: string; happy?: boolean; children?: ReactNode };
export function Says({ title, text, happy = false, children }: Props) {
  return (
    <header className="says">
      <Mira happy={happy} />
      <div className="speech" key={title}>
        <div aria-live="polite"><h1>{title}</h1>{text && <p>{text}</p>}</div>
        {children}
      </div>
    </header>
  );
}

export function Mira({ happy = false }: { happy?: boolean }) {
  return (
    <svg className={happy ? "mira happy" : "mira"} viewBox="0 0 160 180" role="img" aria-label="Mira, your guide">
      <path className="hair" d="M38 82q-6-58 42-58t42 58q4 30-10 42H48Q34 112 38 82z" />
      <path className="coat" d="M14 180q0-46 44-52h44q44 6 44 52z" />
      <path className="scrub" d="M60 127l20 26 20-26v53H60z" />
      <path className="skin" d="M68 104h24v24q-12 14-24 0z" />
      <path className="skin" d="M50 74q0-30 30-30t30 30-12 42-18 8-18-8-12-42z" />
      <path className="hair" d="M48 76q2-34 32-34t32 34q-14-4-22-18-14 16-42 18z" />
      <g className="cap"><path d="M52 40q28-18 56 0l-5 16q-23-10-46 0z" /><path className="plus" d="M77 33h6v5h5v6h-5v5h-6v-5h-5v-6h5z" /></g>
      <g className="eyes"><circle cx="68" cy="82" r="3.4" /><circle cx="92" cy="82" r="3.4" /></g>
      <path className="line" d={happy ? "M68 98q12 13 24 0" : "M71 101q9 5 18 0"} />
      <path className="line steth" d="M58 130q-4 26 14 30M102 130q3 16-6 22" /><circle className="plus" cx="94" cy="156" r="6" />
      <g className="arm"><path className="skin" d="M135 104q-3-12 4-13l3-7q4-1 4 4l5-2q4 2 1 7-1 9-7 15z" /><path className="coat" d="M116 150q14-14 18-48l14 4q-3 44-26 64z" /></g>
    </svg>
  );
}
