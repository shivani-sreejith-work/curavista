// The demo's forecast, made inside the browser: three simple methods compete on past weeks. With a key, six methods compete in the back end
export type Point = { week: string; full: number };
export type Outlook = {
  method: string; miss: number; noChange: number; dates: number; held: number | null; enough: boolean;
  scores: { model: string; check: number }[]; future: { week: string; forecast: number; low: number; high: number }[];
};

const AHEAD = [1, 2, 3, 4];
const LEAST = 8; // weeks a method needs before its first test
export const NEEDED = LEAST + 8;
const average = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;

// A steady level: newer weeks count more than older ones (exponential smoothing)
const level = (past: number[]) => past.slice(-30).reduce((sum, value) => 0.5 * value + 0.5 * sum);

// How far it moved from this time last year, using 3-week averages so one odd week matters less
function lastYear(past: number[], n: number) {
  const around = (i: number) => average([past[i - 1], past[i], past[i + 1]]);
  return around(past.length - 53 + n) - around(past.length - 53);
}

const methods: Record<string, (past: number[]) => number[]> = {
  "No change": (past) => AHEAD.map(() => past.at(-1)!),
  "Recent level": (past) => AHEAD.map(() => level(past)),
  "Level and last year": (past) => AHEAD.map((n) => level(past) + 0.5 * lastYear(past, n)),
};

// Weeks must follow each other. Fill a gap of 1 or 2 weeks, and start again after a longer one
export function tidy(weeks: Point[]): Point[] {
  const day = 86400000;
  let result: Point[] = [];
  for (const next of weeks) {
    const last = result.at(-1);
    const gap = last ? Math.round((Date.parse(next.week) - Date.parse(last.week)) / day / 7) : 1;
    if (gap > 3) result = [];
    else for (let i = 1; i < gap; i++) result.push({ week: later(last!.week, i), full: last!.full + ((next.full - last!.full) * i) / gap });
    result.push(next);
  }
  return result;
}

export const later = (week: string, n: number) => new Date(Date.parse(week) + n * 7 * 86400000).toISOString().slice(0, 10);

export function forecastOwn(weeks: Point[]): Outlook | null {
  const values = weeks.map((w) => w.full);
  if (values.length < NEEDED) return null;
  const starts = Array.from({ length: Math.min(26, values.length - LEAST - 4 + 1) }, (_, i) => values.length - 4 - i);
  const allowed = Object.keys(methods).filter((name) => !name.includes("last year") || Math.min(...starts) >= 54);
  const misses = (name: string) => starts.map((n) => methods[name](values.slice(0, n)).map((guess, i) => Math.abs(guess - values[n + i])));
  const results = allowed.map((name) => ({ name, all: misses(name) })).map((r) => ({ ...r, miss: average(r.all.flat()) }));
  const best = results.reduce((a, b) => (b.miss < a.miss ? b : a));
  const likely = (i: number) => best.all.map((m) => m[i]).sort((a, b) => a - b)[Math.ceil(starts.length * 0.9) - 1]; // 9 in 10 past misses were smaller
  return {
    method: best.name, miss: best.miss, noChange: results[0].miss, dates: starts.length, held: null, enough: values.length >= 52,
    scores: results.map((r) => ({ model: r.name, check: r.miss })),
    future: methods[best.name](values).map((forecast, i) => ({ week: later(weeks.at(-1)!.week, i + 1), forecast: Math.max(0, forecast), low: Math.max(0, forecast - likely(i)), high: forecast + likely(i) })),
  };
}

// What the file itself shows, in plain sentences
export function reasonsOwn(weeks: Point[], own: Outlook): string[] {
  const values = weeks.map((w) => w.full), last = values.at(-1)!;
  const move = (change: number) => (Math.abs(change) < 0.5 ? "stayed about the same" : `${change > 0 ? "went up" : "went down"} by ${Math.round(Math.abs(change))} patients`);
  const usual = last - average(values.slice(-26));
  const found = [
    `In the last 4 weeks it ${move(last - values.at(-5)!)}.`,
    Math.abs(usual) < 0.5 ? "It is about as busy as usual." : `That is ${Math.round(Math.abs(usual))} patients ${usual < 0 ? "below" : "above"} your average for the last ${Math.min(26, values.length)} weeks.`,
  ];
  if (values.length >= 53) found.push(`At this time last year it ${move(values.at(-49)! - values.at(-53)!)} in 4 weeks.`);
  found.push(`“${own.method}” came closest on ${own.dates} past dates. It missed by ${own.miss.toFixed(1)} patients on average${own.method === "No change" ? "." : `, and guessing no change by ${own.noChange.toFixed(1)}.`}`);
  return found;
}
