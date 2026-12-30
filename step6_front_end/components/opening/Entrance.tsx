"use client";
// The way in: open the lock with your key, or walk through a door of the demo
import type { Role } from "@/lib/api";
import { Icon, type IconName } from "../shared/Icon";
import { Mira } from "../shared/Says";
import { Go } from "../shared/where";
import { Lock } from "./Lock";

const doors: [Role, string, string, IconName][] = [["manager", "Manager", "Fill the rota", "rota"], ["care", "Care team", "Plan follow-up calls", "care"], ["analyst", "Analyst", "Check the forecast", "analyst"]];

export function Entrance() {
  return (
    <section className="entrance" id="entrance">
      <div className="lock" id="lock">
        <Mira happy />
        <Lock />
      </div>
      <div className="hall">
        <div>
          <h2>New here? Pick a door</h2>
          <p>It’s a free demo with made-up patients. The Manager is a good start.</p>
        </div>
        <div className="doors">
          {doors.map(([role, name, job, icon]) => (
            <Go key={role} to={role} className={`door ${role}`}>
              {role === "manager" && <em>Start here</em>}
              <span className="sign"><Icon name={icon} size={34} /></span>
              <span className="frame"><span className="leaf"><i /></span></span>
              <b>{name}</b><span>{job}</span>
            </Go>
          ))}
        </div>
        <a className="have-key" href="#lock" onClick={(e) => { e.preventDefault(); document.getElementById("lock")!.scrollIntoView({ behavior: "smooth" }); }}>I have a key</a>
      </div>
    </section>
  );
}
