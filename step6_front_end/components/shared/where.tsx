"use client";
// Moving around. The address ends in something like #manager-rota, so Back works and the page never reloads
import { useSyncExternalStore, type ReactNode } from "react";

const listen = (tell: () => void) => { addEventListener("hashchange", tell); return () => removeEventListener("hashchange", tell); };
export const useWhere = () => useSyncExternalStore(listen, () => location.hash.slice(1), () => "");

// The old screen flows into the new one, in browsers that can do that
export function go(to: string) {
  if (location.hash === `#${to}`) return;
  const move = () => new Promise<void>((done) => { addEventListener("hashchange", () => setTimeout(done), { once: true }); location.hash = to; });
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (calm || !document.startViewTransition) move(); else document.startViewTransition(move);
  scrollTo(0, 0);
}

export function Go({ to, children, ...more }: { to: string; children: ReactNode; className?: string; "aria-current"?: "page" }) {
  return <a {...more} href={`#${to}`} onClick={(e) => { if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); go(to); } }}>{children}</a>;
}
