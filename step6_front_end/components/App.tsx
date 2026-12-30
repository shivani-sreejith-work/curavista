"use client";
// The whole app: the entrance, or the screens of your role. Everything opens in place
import { useEffect, useState, type ReactNode } from "react";
import { SWRConfig } from "swr";
import type { Role } from "@/lib/api";
import { siteName } from "@/lib/site";
import { ChosenProvider } from "./analyst/ChosenState";
import { OwnForecast, OwnPatients } from "./analyst/Own";
import { Accuracy, Evidence, LookBackScreen, States } from "./analyst/Screens";
import { CallList } from "./care/CallList";
import { NotesSearch } from "./care/NotesSearch";
import { PatientList } from "./care/PatientList";
import { Queue } from "./care/Queue";
import { PastWeeks } from "./manager/PastWeeks";
import { Rota } from "./manager/Rota";
import { SetUp } from "./manager/SetUp";
import { Entrance } from "./opening/Entrance";
import { Opening } from "./opening/Opening";
import { Hospitals } from "./people/Hospitals";
import { TeamScreen } from "./people/TeamScreen";
import { About } from "./shared/About";
import { Idle } from "./shared/Idle";
import { Icon, type IconName } from "./shared/Icon";
import { MemoryProvider, useMemory } from "./shared/Memory";
import { Go, useWhere } from "./shared/where";

type Screen = [address: string, name: string, icon: IconName, screen: ReactNode];
type Job = { name: string; icon: IconName; demo: Screen[]; own: Screen[] }; // the demo shows sample numbers, and "own" shows a hospital's own
const plan: Screen[] = [["rota", "Plan", "rota", <Rota />], ["past", "Past weeks", "past", <PastWeeks />], ["place", "My place", "place", <SetUp />]];
const patients: Screen[] = [["queue", "Queue", "care", <Queue />], ["calls", "Call list", "call", <CallList />]];
const jobs: Record<Role, Job> = {
  manager: { name: "Manager", icon: "rota", demo: plan, own: plan },
  care: { name: "Care team", icon: "care", demo: [...patients, ["notes", "Notes", "notes", <NotesSearch />]], own: [...patients, ["list", "Patient list", "list", <PatientList />]] },
  analyst: { name: "Analyst", icon: "analyst", demo: [["states", "States", "map", <States />], ["accuracy", "Accuracy", "target", <Accuracy />], ["tests", "Tests", "test", <Evidence />], ["back", "Look back", "past", <LookBackScreen />]], own: [["forecast", "Forecast", "target", <OwnForecast />], ["patients", "Patients", "care", <OwnPatients />]] },
  admin: { name: "Admin", icon: "place", demo: [], own: [["team", "My team", "care", <TeamScreen />]] },
  owner: { name: "Owner", icon: "place", demo: [], own: [["hospitals", "Hospitals", "place", <Hospitals />]] },
};
const demoJobs: Role[] = ["manager", "care", "analyst"];

export function App() {
  return <MemoryProvider><Answers /></MemoryProvider>;
}

// Keeps the answers of the back end. Every visit starts with an empty memory, so nobody sees the answers of the person before
function Answers() {
  const { visit, who, signOut } = useMemory();
  const [problem, setProblem] = useState("");
  const onError = (error: Error & { status?: number }) => {
    if (error.status === 401 && who?.role) { signOut(); setProblem("Your visit has ended. Please sign in again."); }
    else setProblem("Some numbers didn’t load. Please try again in a minute.");
  };
  return (
    <SWRConfig key={visit} value={{ provider: () => new Map(), onError, onSuccess: () => setProblem("") }}>
      <ChosenProvider><Screens /></ChosenProvider>
      {problem && <p className="toast" role="alert">{problem}</p>}
    </SWRConfig>
  );
}

function Screens() {
  const where = useWhere();
  const { who } = useMemory();
  const [wanted, address] = where.split("-");
  const role = who?.role ?? demoJobs.find((job) => job === wanted) ?? null;
  useEffect(() => { document.documentElement.dataset.role = role ?? "none"; }, [role]);
  if (!role) return <main>{where !== "start" && <Opening />}<Entrance /></main>;
  if (!who) return null; // one moment, still checking your key
  const screens = who.role ? jobs[role].own : jobs[role].demo;
  const open = screens.find(([a]) => a === address) ?? screens[0];
  return (
    <div className={`shell ${role}`}>
      <Side role={role} screens={screens} open={open[0]} />
      <main className="screen" key={role + open[0]}>{open[3]}</main>
      {who.role && <Idle />}
    </div>
  );
}

function Side({ role, screens, open }: { role: Role; screens: Screen[]; open: string }) {
  const { who, signOut, saving } = useMemory();
  const [about, setAbout] = useState(false);
  return (
    <header className="side">
      <Go to="start" className="brand">{siteName}</Go>
      {!who?.role && <div className="who" role="group" aria-label="See the demo as">{demoJobs.map((job) => <Go key={job} to={job} aria-current={job === role ? "page" : undefined}><Icon name={jobs[job].icon} size={26} />{jobs[job].name}</Go>)}</div>}
      <nav aria-label={jobs[role].name}>{screens.map(([address, name, icon]) => <Go key={address} to={`${role}-${address}`} aria-current={address === open ? "page" : undefined}><Icon name={icon} />{name}</Go>)}</nav>
      <div className="foot">
        {who?.role ? <><b>{who.place}</b><span>{jobs[role].name}</span><span role="status">{saving}</span><button onClick={signOut}>Sign out</button></> : <><b>Demo</b><span>Made-up hospital</span><Go to="start">Sign in with a key</Go></>}
        <button className="bare" onClick={() => setAbout(true)}>About</button>
      </div>
      {about && <About close={() => setAbout(false)} />}
    </header>
  );
}
