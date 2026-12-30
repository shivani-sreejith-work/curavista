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
      <div className="lock">
        <Mira happy />
        <Lock />
      </div>
      <div className="hall">
        <h2>No key? View the demo</h2>
        <div className="doors">
          {doors.map(([role, name, job, icon]) => (
            <Go key={role} to={role} className={`door ${role}`}>
              <span className="sign"><Icon name={icon} size={34} /></span>
              <span className="frame"><span className="leaf"><i /></span></span>
              <b>{name}</b><span>{job}</span>
            </Go>
          ))}
        </div>
      </div>
    </section>
  );
}
