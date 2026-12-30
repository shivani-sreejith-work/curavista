"use client";
// A game: guess how full hospitals will be, then see if you were closer than the model
import { useState } from "react";
import { ask, useAnswer, type LookBack, type PastScore } from "@/lib/api";
import { fullDay, longDay, percent } from "@/lib/format";
import { nameOf, states } from "@/lib/states";
import { Slider } from "../shared/Slider";
import { TimeChart } from "../shared/TimeChart";
import { rowsOf } from "./TimeMachine";

const rounds = 5;
const anyOf = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];

export function BeatTheModel() {
  const { data: scores = [] } = useAnswer<PastScore[]>("/past");
  const [round, setRound] = useState<LookBack>();
  const [guess, setGuess] = useState(0);
  const [shown, setShown] = useState(false);
  const [wins, setWins] = useState<boolean[]>([]);

  async function next() {
    // Only the 13 newest dates, which were not used to choose the model. Skip weeks with an unreliable real number
    let found: LookBack;
    do found = await ask(`/past/${anyOf(Object.keys(states))}?date=${anyOf(scores.slice(-13)).date}`);
    while (found.future[3].real === null);
    setRound(found); setGuess(Math.round(found.past.at(-1)!.occupancy)); setShown(false);
    if (wins.length === rounds) setWins([]);
  }

  if (!round) return <button className="main-button" disabled={!scores.length} onClick={next}>Start the game</button>;
  const last = round.future[3];
  const [yours, models] = [Math.abs(guess - last.real!), Math.abs(last.forecast - last.real!)];
  const over = shown && wins.length === rounds;
  const won = wins.filter(Boolean).length;
  return (
    <div aria-live="polite">
      <h3>Round {shown ? wins.length : wins.length + 1} of {rounds}: {nameOf(round.place)}, {fullDay(round.date)}</h3>
      <TimeChart rows={rowsOf(round, shown)} height={260} />
      {!shown && <>
        <Slider label={`How full will hospitals be on ${longDay(last.week)}?`} text={`${guess}%`} value={guess} min={30} max={100} onChange={setGuess} />
        <button className="main-button" onClick={() => { setShown(true); setWins([...wins, yours < models]); }}>Lock in my guess</button>
      </>}
      {shown && <>
        <p>It was really <b>{percent(last.real!)}</b>. You missed by {yours.toFixed(1)} points and the model by {models.toFixed(1)}. <b>{yours < models ? "You win this round!" : yours === models ? "It’s a tie." : "The model wins this round."}</b></p>
        {over && <p className="mint">You beat the model in {won} of {rounds} rounds.</p>}
        <button className="main-button" onClick={next}>{over ? "Play again" : "Next round"}</button>
      </>}
    </div>
  );
}
