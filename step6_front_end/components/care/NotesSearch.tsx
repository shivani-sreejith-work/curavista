"use client";
// Finds patient notes by meaning, not only by exact words
import { useState } from "react";
import { useAnswer, type Note } from "@/lib/api";
import { Says } from "../shared/Says";

const examples = ["who needs a ride", "confused by charges", "wants a second opinion"];

export function NotesSearch() {
  const [question, setQuestion] = useState(examples[0]);
  const { data = [], error } = useAnswer<Note[]>(`/demo/notes?limit=20&question=${encodeURIComponent(question)}`);
  // Many made-up notes say almost the same thing, so show each kind of note once
  const reason = (note: string) => note.split(", ").slice(2).join(", ");
  const notes = data.filter((n, i) => data.findIndex((other) => reason(other.note) === reason(n.note)) === i).slice(0, 4);
  return (
    <>
      <Says title="What did patients say?" text="Ask in your own words. I look for the meaning"><span className="tag">Made-up patients</span></Says>
      <form className="search" onSubmit={(e) => { e.preventDefault(); setQuestion(String(new FormData(e.currentTarget).get("question"))); }}>
        <input key={question} name="question" aria-label="Search the notes" defaultValue={question} required minLength={3} maxLength={200} />
        <button>Search</button>
      </form>
      <div className="chips">{examples.map((e) => <button key={e} onClick={() => setQuestion(e)}>{e}</button>)}</div>
      {error && <p>The search didn’t work. Please try again.</p>}
      {notes[0]?.match === "weak" && <p className="alert">These are weak matches, so they may not answer your question.</p>}
      <ul className="list">
        {notes.map((n) => <li key={n.patient_id}><span>{n.note}<br /><small>Patient {n.patient_id}</small></span><b>{n.match} match</b></li>)}
      </ul>
    </>
  );
}
