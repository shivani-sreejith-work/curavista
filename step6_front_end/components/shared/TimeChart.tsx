"use client";
// The line chart used everywhere: past weeks in sand, a forecast in mint, and what really happened in cream
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { chartScale, day, percent } from "@/lib/format";

export type Row = { week: string; past?: number | null; next?: number; range?: [number, number]; real?: number | null };

const small = { fill: "var(--quiet)", fontSize: 13 };
const plain = { tickLine: false, axisLine: false, tick: small };
const line = { connectNulls: true, dot: false, isAnimationActive: false } as const;

export function TimeChart({ rows, height = 230, unit = "%" }: { rows: Row[]; height?: number; unit?: string }) {
  if (!rows.length) return <div style={{ height }} />;
  const scale = chartScale(unit, rows.flatMap((r) => [r.past, r.real, ...(r.range ?? [])]).filter((v) => typeof v === "number"));
  const amount = (value: number) => (unit ? `${percent(value)} full` : `${Math.round(value)} patients`);
  const has = (key: keyof Row) => rows.some((r) => r[key] !== undefined);
  return (
    <>
      <ResponsiveContainer width="100%" height={height}>
        <ComposedChart data={rows} margin={{ top: 10, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis dataKey="week" tickFormatter={day} minTickGap={45} {...plain} />
          <YAxis {...scale} width={44} {...plain} />
          <Tooltip content={({ active, payload }) => {
            const row = payload?.[0]?.payload as Row | undefined;
            if (!active || !row) return null;
            return (
              <div className="tip">
                <b>{day(row.week)}</b>
                {row.past === null && <div>Too few hospitals reported</div>}
                {typeof row.past === "number" && <div>{amount(row.past)}</div>}
                {row.past === undefined && row.next !== undefined && <div>Forecast {amount(row.next)}</div>}
                {row.past === undefined && row.range && <div>Likely {amount(row.range[0])} to {amount(row.range[1])}</div>}
                {row.past === undefined && typeof row.real === "number" && <div>Really {amount(row.real)}</div>}
              </div>
            );
          }} />
          <Area dataKey="range" fill="var(--mint)" fillOpacity={0.25} stroke="none" {...line} />
          <Line dataKey="past" stroke="var(--sand)" strokeWidth={2.5} {...line} />
          <Line dataKey="next" stroke="var(--mint)" strokeWidth={3.5} {...line} />
          <Line dataKey="real" stroke="var(--cream)" strokeWidth={3} strokeDasharray="2 6" strokeLinecap="round" {...line} />
        </ComposedChart>
      </ResponsiveContainer>
      <p className="key">
        <span><i className="up" />past weeks</span>
        {has("next") && <span><i className="down" />forecast and its likely range</span>}
        {has("real") && <span><i className="dots" />what really happened</span>}
      </p>
    </>
  );
}
