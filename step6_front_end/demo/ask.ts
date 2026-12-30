// The online demo's stand-in for the back end. It keeps everything in this page, and its keys only show how sign-in feels
import { forecastOwn, type Point } from "@/lib/forecast";

export class Refused extends Error { constructor(public status: number, message: string) { super(message); } }
type Any = any;
const files: Record<string, Promise<Any>> = {};
const load = (name: string) => (files[name] ??= fetch(`data/${name}.json`).then((r) => r.json()));
const find = async (name: string, address: string) => (await load(name)).find((row: Any) => row[0] === address)?.[1];
const roles: Record<string, string> = { OWNER: "owner", ADMIN: "admin", MANAGER: "manager", CARE: "care", ANALYST: "analyst" };
const today = () => new Date().toISOString().slice(0, 10);
const newKey = (role: string, place: string) => { const key = `CURA-DEMO-${role.toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`; keys[key] = { role, place }; return key; };
const keys: Record<string, { role: string; place: string; id?: number }> = {};
type Home = { id: number; name: string; paused: boolean; saved: Any; facts: Any; people: Any[]; choices: Any[]; team: Any[]; log: Any[] };
const homes: Record<string, Home> = {};
const home = (name: string) => (homes[name] ??= { id: Object.keys(homes).length + 1, name, paused: false, saved: null, facts: null, people: [], choices: [], team: [], log: [] });
home("My Hospital");
let who: { role: string | null; place: string | null } = { role: null, place: null };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function ask(address: string, body?: Any, method = body ? "POST" : "GET"): Promise<Any> {
  const [path, query = ""] = address.split("?"), parts = path.split("/").filter(Boolean), post = method !== "GET";
  if (path === "/me") return who;
  if (path === "/logout") return (who = { role: null, place: null });
  if (path === "/login") {
    const key = body.key.trim().toUpperCase(), easy = roles[key.replace("CURA-DEMO-", "")];
    const found = keys[key] ?? (easy && { role: easy, place: easy === "owner" ? "Curavista" : "My Hospital" });
    if (!found || (found.place !== "Curavista" && home(found.place).paused)) throw new Refused(401, "This key doesn't work. In the online demo, tap one of the sample keys");
    if (["owner", "admin", "manager"].includes(found.role) && !body.code) return { needs: "code" };
    if (body.code && !/^\d{6}$/.test(body.code)) throw new Refused(401, "Type any 6 numbers in the online demo");
    who = { role: found.role, place: found.place };
    return who;
  }
  if (!who.role) return demo(address, path, query, body);
  const here = home(who.place!);
  const log = (what: string) => here.log.unshift({ at: new Date().toISOString(), person: who.role![0].toUpperCase() + who.role!.slice(1), what });
  if (parts[0] === "hospitals") {
    const all = Object.values(homes).filter((h) => h.name !== "Curavista");
    if (!post) return all.map((h) => ({ id: h.id, name: h.name, paused: h.paused, people: h.team.filter((t) => !t.stopped).length + 1, last_seen: h.log.length ? today() : null }));
    if (parts.length === 1) { if (homes[body.name]) throw new Refused(409, "There is already a hospital with this name"); home(body.name); return { key: newKey("admin", body.name) }; }
    const one = all.find((h) => h.id === +parts[1])!;
    if (parts[2] === "pause") { one.paused = body.paused; return {}; }
    return { key: newKey("admin", one.name) };
  }
  if (parts[0] === "team") {
    if (!post) return { people: [...here.team], has_numbers: !!here.saved, has_patients: !!here.facts, log: here.log.slice(0, 12) };
    if (parts.length === 1) { here.team.push({ id: here.team.length + 1, person: body.person, role: body.role, stopped: false, last_seen: null }); log(`Made a key for ${body.person}`); return { key: newKey(body.role, here.name) }; }
    here.team.find((t) => t.id === +parts[1]).stopped = true; return {};
  }
  if (path === "/place/forecast") { await wait(900); return forecastOwn(body.weeks as Point[]); }
  if (path === "/place") { if (!post) return here.saved; here.saved = body; log("Changed the plan"); return {}; }
  if (path === "/risk-model") { const count = new Map<string, Any>(); here.choices.forEach((c) => { const k = c.choice + c.reason; count.set(k, { ...c, times: (count.get(k)?.times ?? 0) + 1 }); }); return { facts: here.facts, decisions: [...count.values()] }; }
  if (path === "/patients" && post) {
    const example = await load("example"); await wait(900);
    if (body.text.trim() !== example.file.trim()) throw new Refused(422, "The online demo only knows the example list. The full app learns from any list");
    here.facts = example.facts; here.people = example.people.map((p: Any) => ({ ...p, choice: null, main_reason: p.reasons[0].reason })).sort((a: Any, b: Any) => b.risk - a.risk); log("Brought in a patient list");
    return here.facts;
  }
  if (path === "/patients") return here.people.map((p) => ({ ...p }));
  const one = here.people.find((p) => p.patient_id === decodeURIComponent(parts[1]));
  if (parts[2] === "decision") { one.choice = body.choice; here.choices.push({ choice: body.choice, reason: body.reason ?? null }); return {}; }
  return one;
}

async function demo(address: string, path: string, query: string, body: Any) {
  if (path === "/demo/risk") {
    const { weights: w, base } = (await load("example")).risk;
    const x = base + ["wait_days", "past_visits", "matching_advocates", "age"].reduce((sum, k) => sum + w[k] * body[k], 0) + w.got_reminder * +body.got_reminder + w[body.condition];
    return { risk: 100 / (1 + Math.exp(-x)) };
  }
  if (path.startsWith("/demo/patients/")) return find("patients", path);
  if (path.startsWith("/past/")) return find("past", address);
  if (path === "/demo/notes") {
    const known = await find("notes", address);
    if (known) return known;
    const words = (new URLSearchParams(query).get("question") ?? "").toLowerCase().split(/\W+/).filter((w) => w.length > 3), rows = await load("patients");
    return rows.map(([, p]: Any) => ({ patient_id: +p.patient_id, note: p.note, similarity: 0, match: "weak", hits: words.filter((w) => p.note.toLowerCase().includes(w)).length })).sort((a: Any, b: Any) => b.hits - a.hits).slice(0, 20);
  }
  return find("main", address);
}
