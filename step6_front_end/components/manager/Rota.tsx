"use client";
// The manager's screen: a hospital with four floors. Each floor is one of the next four weeks. Fill it, and its lights turn on
import { useState } from "react";
import { board, count, fix, type Mood } from "@/lib/plan";
import { Drawer } from "../shared/Drawer";
import { Icon, type IconName } from "../shared/Icon";
import { useMemory } from "../shared/Memory";
import { CheckIn } from "./CheckIn";
import { Floor } from "./Floor";
import { PlanPaper } from "./PlanPaper";
import { SetUp } from "./SetUp";
import { Says } from "../shared/Says";

const moods: [Mood, string, IconName][] = [["low", "Quiet", "calm"], ["forecast", "Expected", "usual"], ["high", "Busy", "busy"]];

export function Rota() {
  const { place, change, mood, setMood } = useMemory();
  const [picked, setPicked] = useState<string>();
  const [paper, setPaper] = useState(false);
  if (!place) return <SetUp />;
  const weeks = board(place, mood);
  const short = weeks.filter((w) => w.short);
  const missing = short.reduce((sum, w) => sum + w.short, 0);
  const open = weeks.find((w) => w.week === picked) ?? short[0] ?? weeks[0];
  const fixAll = () => { setPicked(open.week); change((p) => weeks.reduce((now, w) => fix(now, w.week, mood), p)); };
  return (
    <>
      <Says happy={!missing} title={missing ? `You are ${count(missing, place.role)} short` : "Every week is covered"}
        text={missing ? "Tap a dark floor, then tap its empty places. Or let me fix it" : "The lights are on. Share the plan with your team"}>
        <div className="row">
          <div className="switch" role="group" aria-label="Plan for">
            {moods.map(([value, name, icon]) => <button key={value} aria-pressed={mood === value} onClick={() => setMood(value)}><Icon name={icon} />{name}</button>)}
          </div>
          {missing ? <button className="go" onClick={fixAll}><Icon name="fix" />Fix all 4 weeks</button> : <button className="go" onClick={() => setPaper(true)}><Icon name="send" />Share the plan</button>}
        </div>
        {!place.outlook.enough && <p className="alert">Only {place.weeks.length} weeks of history. Treat this forecast as a first guess until you have a full year.</p>}
      </Says>
      <div className={missing ? "building" : "building lit"}>
        <div className="roof"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M15 4h10v11h11v10H25v11H15V25H4V15h11z" /></svg><b>{place.name}</b></div>
        {weeks.map((w) => <Floor key={w.week} week={w} open={w.week === open.week} pick={() => setPicked(w.week)} />)}
        <Street />
      </div>
      <CheckIn />
      {paper && <Drawer title="Your staff plan" close={() => setPaper(false)}><PlanPaper weeks={weeks} /></Drawer>}
    </>
  );
}

function Street() {
  return (
    <svg className="street" viewBox="0 0 1000 90" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <path className="ground" d="M0 78h1000v12H0z" />
      <path className="porch" d="M420 14h160v8H420zM432 22h136v56H432z" /><path className="glow" d="M446 32h50v46h-50zM504 32h50v46h-50z" />
      <path className="tree" d="M110 78V60a30 30 0 1 1 8 0v18zM190 78V66a20 20 0 1 1 6 0v12zM880 78V58a32 32 0 1 1 8 0v20z" />
      <path className="van" d="M668 34h84v12h18l16 16v14H668z" /><path className="stripe" d="M668 56h118v6H668zM700 38h7v5h5v7h-5v5h-7v-5h-5v-7h5z" /><path className="wheel" d="M692 68a9 9 0 1 0 .1 0zM764 68a9 9 0 1 0 .1 0z" />
    </svg>
  );
}
