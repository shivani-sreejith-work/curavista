// The online demo reads a CSV with a few lines of code. The full app uses DuckDB
let rows: Record<string, string>[] = [];
export async function openCsv(file: File) {
  const [head, ...lines] = (await file.text()).trim().split(/\r?\n/).map((l) => l.split(",").map((c) => c.replace(/^"|"$/g, "")));
  if (head.length < 2) throw new Error("not a table");
  rows = lines.map((l) => Object.fromEntries(head.map((h, i) => [h, l[i]])));
  return head;
}
export async function weekly(date: string, patients: string) {
  const weeks = new Map<string, number[]>();
  for (const r of rows) {
    const d = new Date(r[date]), n = parseFloat(r[patients]);
    if (isNaN(+d) || !(n >= 0)) continue;
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    const k = d.toISOString().slice(0, 10); weeks.set(k, [...(weeks.get(k) ?? []), n]);
  }
  return [...weeks].sort().map(([week, v]) => ({ week, patients: v.reduce((a, b) => a + b, 0) / v.length, days: v.length }));
}
