"use client";
// The model against a simple guess, on each of 26 past dates
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useAnswer, type PastScore } from "@/lib/api";
import { fullDay } from "@/lib/format";

const plain = { tickLine: false, axisLine: false, tick: { fill: "var(--quiet)", fontSize: 13 } };
const month = (date: string) => new Date(date).toLocaleDateString("en-GB", { month: "short", year: "numeric" });

export function ModelRecord() {
  const { data = [] } = useAnswer<PastScore[]>("/past");
  const better = data.filter((s) => s.model < s.guess).length;
  return (
    <>
      <h2>Closer than a simple guess on {better} of {data.length} dates</h2>
      <p>Average miss in percentage points. Lower is better.</p>
      <ResponsiveContainer width="100%" height={260}>
        <LineChart data={data} margin={{ top: 10, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis dataKey="date" tickFormatter={month} minTickGap={50} {...plain} />
          <YAxis domain={[0, (most: number) => Math.ceil(most)]} allowDecimals={false} width={34} {...plain} />
          <Tooltip content={({ active, payload }) => active && payload?.[0] ? <div className="tip"><b>{fullDay(payload[0].payload.date)}</b><div>Model {payload[0].payload.model}</div><div>Simple guess {payload[0].payload.guess}</div></div> : null} />
          <Line dataKey="guess" stroke="var(--sand)" strokeWidth={2.5} dot={false} isAnimationActive={false} />
          <Line dataKey="model" stroke="var(--mint)" strokeWidth={3.5} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
      <p className="key"><span><i className="down" />the model</span><span><i className="up" />guess that nothing changes</span></p>
    </>
  );
}
