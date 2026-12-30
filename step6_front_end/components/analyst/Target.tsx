// A target: the closer a method is to the middle, the smaller its average miss on past dates
type Score = { model: string; check: number };
const names: Record<string, string> = {
  lightgbm: "LightGBM (used here)", lightgbm_with_variants: "LightGBM with variants", chronos2: "Chronos-2",
  exponential_smoothing: "Exponential smoothing", arima: "ARIMA", simple_guess: "Guess: no change", prophet: "Prophet",
};

export function Target({ scores, used, note }: { scores: Score[]; used: string; note: string }) {
  if (!scores.length) return null;
  const models = scores.toSorted((a, b) => a.check - b.check);
  const most = Math.max(1, Math.ceil(models.at(-1)!.check)), rings = [most, (most * 2) / 3, most / 3];
  return (
    <div className="split target">
      <svg viewBox="-200 -200 400 400" role="img" aria-label="Each method’s average miss, as its distance from the middle">
        {rings.map((r, i) => <g key={r}><circle r={(r / most) * 186} className={`ring${3 - i}`} /><text y={(-r / most) * 186 + 16}>{Number.isInteger(r) ? r : r.toFixed(1)}</text></g>)}
        <circle r="4" className="middle" />
        {models.map((m, i) => {
          const turn = (i / models.length) * 2 * Math.PI + 0.45, far = (m.check / most) * 186;
          return <g key={m.model} className={m.model === used ? "ours" : "other"} transform={`translate(${Math.cos(turn) * far} ${Math.sin(turn) * far})`}><circle r="13" /><text y="5">{i + 1}</text></g>;
        })}
      </svg>
      <div>
        <ol className="list">{models.map((m, i) => <li key={m.model}><span>{i + 1}. {names[m.model] ?? m.model}</span><b>{m.check.toFixed(2)}</b></li>)}</ol>
        <small>{note}</small>
      </div>
    </div>
  );
}
