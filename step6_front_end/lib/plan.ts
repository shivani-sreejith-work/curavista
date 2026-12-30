// The plan: how many staff each week needs, who fills the empty places, and what happens at the weekly check-in
import { forecastOwn, later, type Outlook, type Point } from "./forecast";

export type Source = "extra" | "temp" | { from: string }; // an extra shift, a temporary person, or someone moved from a quieter week
export type Past = { week: string; said: number; low: number; high: number; was: number; needed: number; had: number };
export type Place = {
  name: string; role: string; staff: number; perStaff: number; sample?: boolean;
  weeks: Point[]; // past weeks, where "full" is the number of patients
  outlook: Outlook; // the next 4 weeks, and how good the forecast is
  coming?: Point[]; // only for the sample: made-up weeks that haven't "happened" yet
  added: Record<string, Source[]>; // who you added, for each week
  away: Record<string, number>; // people on leave, for each week
  past: Past[];
};
export type Mood = "low" | "forecast" | "high";
export type Week = { week: string; away: number; patients: number; low: number; high: number; need: number; base: number; added: Source[]; have: number; short: number; spare: number };

export const roles = ["nurses", "carers", "doctors", "staff"];
export const one = (role: string) => (role === "staff" ? "person" : role.slice(0, -1));
export const count = (n: number, role: string) => `${n} ${n === 1 ? one(role) : role}`;
export function board(place: Place, mood: Mood = "forecast"): Week[] {
  return place.outlook.future.map((w) => {
    const patients = Math.round(w[mood]);
    const lent = Object.values(place.added).flat().filter((s) => typeof s === "object" && s.from === w.week).length;
    const added = place.added[w.week] ?? [];
    const away = place.away[w.week] ?? 0;
    const [need, base] = [Math.ceil(patients / place.perStaff), place.staff - away - lent];
    const have = base + added.length;
    return { week: w.week, away, patients, low: Math.round(w.low), high: Math.round(w.high), need, base, added, have, short: Math.max(0, need - have), spare: Math.max(0, have - need) };
  });
}

export const add = (place: Place, week: string, who: Source[]): Place => ({ ...place, added: { ...place.added, [week]: [...(place.added[week] ?? []), ...who] } });
export const setAway = (place: Place, week: string, away: number): Place => ({ ...place, away: { ...place.away, [week]: Math.min(place.staff, Math.max(0, away)) } });
export const remove = (place: Place, week: string, i: number): Place => ({ ...place, added: { ...place.added, [week]: place.added[week].filter((_, n) => n !== i) } });

// Fills a week: first people from quieter weeks, then extra shifts for up to 1 in 10 of your staff, then temporary people
export function fix(place: Place, week: string, mood: Mood): Place {
  for (;;) {
    const weeks = board(place, mood);
    const now = weeks.find((w) => w.week === week)!;
    if (!now.short) return place;
    const quiet = weeks.filter((w) => w.week !== week).reduce((a, b) => (b.spare > a.spare ? b : a));
    const extras = now.added.filter((s) => s === "extra").length;
    place = add(place, week, [quiet.spare ? { from: quiet.week } : extras < Math.ceil(place.staff / 10) ? "extra" : "temp"]);
  }
}

// A week is over: compare it with what we said, remember it, and move on by one week with a new forecast
export const withWeek = (place: Place, was: number) => [...place.weeks, { week: nextWeek(place), full: was }];
export function checkIn(place: Place, was: number, outlook: Outlook): Place {
  const [next] = board(place);
  const { [next.week]: _, ...added } = place.added;
  const result = { week: next.week, said: next.patients, low: next.low, high: next.high, was, needed: Math.ceil(was / place.perStaff), had: next.have };
  const coming = place.coming?.slice(1);
  return { ...place, weeks: withWeek(place, was), outlook, coming, added, past: [result, ...place.past] };
}

const monday = (date: Date) => new Date(date.getTime() - ((date.getUTCDay() + 6) % 7) * 86400000).toISOString().slice(0, 10);
export const nextWeek = (place: Place) => later(place.weeks.at(-1)!.week, 1);
export const isOver = (week: string) => later(week, 1) <= monday(new Date()); // the Monday after it has arrived

// The sample hospital: made-up numbers, moved so that they end last week. The newest 4 weeks wait for the check-ins
export function sampleFrom(weeks: Point[]): Place {
  const move = Math.round((Date.parse(later(monday(new Date()), -1)) - Date.parse(weeks.at(-5)!.week)) / 604800000);
  const moved = weeks.map((w) => ({ week: later(w.week, move), full: Math.round(w.full) }));
  return { name: "Riverside Hospital", role: "nurses", staff: 40, perStaff: 5, sample: true, weeks: moved.slice(0, -4), outlook: forecastOwn(moved.slice(0, -4))!, coming: moved.slice(-4), added: {}, past: [],
    away: Object.fromEntries([2, 1, 4, 0, 3, 1, 2, 0].map((n, i) => [later(moved.at(-4)!.week, i), n])) };
}

export function planText(place: Place, weeks: Week[]) {
  const who = (w: Week) => [
    [w.added.filter((s) => s === "extra").length, "extra shifts"], [w.added.filter((s) => s === "temp").length, "temporary"], [w.added.filter((s) => typeof s === "object").length, "moved from a quieter week"]]
    .filter(([n]) => n).map(([n, name]) => `${n} ${name}`).join(", ");
  return weeks.map((w) => ({ week: w.week, patients: w.patients, needed: w.need, planned: w.have, how: who(w) || "your usual team", short: w.short }));
}
