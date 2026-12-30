// Turns raw values into text for people
export const percent = (value: number) => `${value.toFixed(1)}%`;
export const signed = (value: number) => (value <= -0.05 ? "−" : "+") + Math.abs(value).toFixed(1);
export const whole = (value: number) => Math.round(value).toLocaleString("en-US");

// Round numbers for the side of a chart, such as 60, 70, 80
export function chartScale(unit: string, values: number[]) {
  const step = Math.max(...values) - Math.min(...values) > 18 ? 10 : 5;
  const from = Math.floor(Math.min(...values) / step) * step;
  const to = Math.ceil(Math.max(...values) / step) * step;
  const ticks = Array.from({ length: (to - from) / step + 1 }, (_, i) => from + i * step);
  return { domain: [from, to], ticks, tickFormatter: (v: number) => `${v}${unit}` };
}

export const day = (week: string) => new Date(week).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
export const fullDay = (week: string) => new Date(week).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
export const longDay = (week: string) => new Date(week).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
export const more = (extra: number) => (extra === 0 ? "the same as today" : `${whole(Math.abs(extra))} ${extra > 0 ? "more" : "fewer"} than today`);

// Gives the person a CSV file to keep
export function saveCsv(name: string, rows: (string | number)[][]) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([rows.map((r) => r.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(",")).join("\n")], { type: "text/csv" }));
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}
