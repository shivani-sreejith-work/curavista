// One member of staff. The colour says where they come from
export function Figure({ kind }: { kind: "team" | "missing" | "extra" | "temp" | "move" }) {
  return (
    <svg className={`figure ${kind}`} viewBox="0 0 40 62" aria-hidden="true">
      <path className="cap" d="M11 9q9-7 18 0l-2 6H13z" />
      <circle cx="20" cy="17" r="8" />
      <path d="M5 60V42q0-14 15-14t15 14v18z" />
      <path className="cross" d="M18 38h4v4h4v4h-4v4h-4v-4h-4v-4h4z" />
    </svg>
  );
}
