"use client";
// The patients, and what your team decided. With a key it is saved in the database. In the demo it is gone after a reload
import { ask, useAnswer, type Patient } from "@/lib/api";
import { useMemory } from "../shared/Memory";

export const usePatients = () => (useMemory().who?.role ? "/patients" : "/demo/patients");

export function useQueue() {
  const { who } = useMemory();
  const { data, error, mutate } = useAnswer<Patient[]>(usePatients());
  async function decide(id: string, choice: "agree" | "override", reason?: string) {
    if (who?.role) await ask(`/patients/${encodeURIComponent(id)}/decision`, { choice, reason });
    await mutate((all) => all?.map((p) => (p.patient_id === id ? { ...p, choice } : p)), { revalidate: false });
  }
  return { patients: data, error, decide };
}
