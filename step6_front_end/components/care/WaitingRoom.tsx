// Ten chairs. Tap someone to open their chart. The chair is empty once you have decided
import type { Patient } from "@/lib/api";

export function WaitingRoom({ room, now, pick }: { room: Patient[]; now?: string; pick: (id: string) => void }) {
  return (
    <div className="waiting">
      {room.map((p, i) => (
        <button key={p.patient_id} disabled={!!p.choice} aria-pressed={p.patient_id === now} aria-label={p.choice ? "Empty chair" : `Patient ${p.patient_id}, ${Math.round(p.risk)}%`} onClick={() => pick(p.patient_id)}>
          <svg viewBox="0 0 80 110" aria-hidden="true">
            <path className="chair" d="M16 44h8v34h34v26h-6V84H26v20h-6V84h-4z" />
            <g className="sitter"><circle cx="38" cy="26" r="11" /><path d={i % 2 ? "M24 76V54q0-14 14-14t14 14v8h12v36h-9V74z" : "M24 76V54q0-14 14-14t14 14v12h12v32h-9V76z"} /></g>
          </svg>
          {p.choice ? (p.choice === "agree" ? "To call" : "Not now") : `${Math.round(p.risk)}%`}
        </button>
      ))}
    </div>
  );
}
