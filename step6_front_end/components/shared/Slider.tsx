"use client";
type Props = { label: string; value: number; text: string; min: number; max: number; step?: number; onChange: (value: number) => void };

export function Slider({ label, value, text, min, max, step = 1, onChange }: Props) {
  return (
    <label className="slider">
      {label} <b>{text}</b>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

export const demandText = (change: number) => (change === 0 ? "as forecast" : `${Math.abs(change)}% ${change > 0 ? "more" : "fewer"} patients`);
