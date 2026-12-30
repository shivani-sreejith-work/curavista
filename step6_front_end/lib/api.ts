// Everything the website asks the back end for, and the shape of each answer
import useSWR from "swr";
import { ask } from "./ask";

export { ask };

// SWR remembers answers, so moving between screens is instant
export function useAnswer<Answer>(address: string | null) {
  return useSWR<Answer>(address, ask, { keepPreviousData: true, revalidateOnFocus: false });
}

// What the back end sends
export type Role = "owner" | "admin" | "manager" | "care" | "analyst";
export type Step = { needs?: "code" | "setup"; picture?: string; secret?: string; spare_codes?: string[] }; // what is missing before you are in
export type Who = { role: Role | null; place: string | null }; // no role means: looking at the demo
export type StateNow = { place: string; now: number; forecast: number; low: number; high: number; change: number; check_first: boolean };
export type Forecast = {
  place: string;
  model_version: number;
  past: { week: string; occupancy: number; low_reporting: boolean }[];
  future: { week: string; forecast: number; low: number; high: number; now: number; now_week: string }[];
};
export type Reasons = { reasons: { reason: string; points: number }[] };
export type Patient = { patient_id: string; risk: number; level: "high" | "normal"; main_reason: string; choice: "agree" | "override" | null };
export type PatientDetails = Omit<Patient, "choice"> & { reasons: { reason: string; points: number }[]; about?: string; note?: string; helps?: string[] };
export type RiskFacts = { finished: number; left: number; current: number; clues: string[]; model?: string; right?: number; checked?: number; problem?: string };
export type RiskModel = { facts: RiskFacts | null; decisions: { choice: string; reason: string | null; times: number }[] };
export type Hospital = { id: number; name: string; paused: boolean; has_numbers: boolean; people: number; last_seen: string | null };
export type Team = {
  people: { id: number; person: string; role: Role; stopped: boolean; last_seen: string | null }[]; has_numbers: boolean; has_patients: boolean;
  log: { at: string; person: string; what: string }[];
};
export type Note = { patient_id: number; note: string; similarity: number; match: "weak" | "fair" | "strong" };
export type Effect = { change: number; low: number; high: number };
export type Experiments = { ab_tests: (Effect & { test: string; without: number; with: number })[]; causal: (Effect & { method: string })[] };
export type ModelScore = { model: string; pick: number; check: number };
export type History = { weeks: string[]; places: { place: string; values: (number | null)[] }[] };
export type PastScore = { date: string; model: number; guess: number };
export type LookBack = {
  place: string; date: string; past: { week: string; occupancy: number }[];
  future: { week: string; forecast: number; low: number; high: number; real: number | null }[];
};
