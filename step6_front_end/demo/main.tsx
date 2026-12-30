// The online demo: the same website, but everything runs in the browser. Build it with: npm run demo
import "@fontsource-variable/figtree";
import "../app/globals.css";
import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { createRoot } from "react-dom/client";
import { App } from "@/components/App";
import { useWhere } from "@/components/shared/where";

const type = (name: string, value: string) => {
  const input = document.querySelector<HTMLInputElement>(`input[name=${name}]`)!;
  input.value = value; input.form!.requestSubmit();
};
async function example(name: string) {
  const box = document.querySelector<HTMLInputElement>("input[type=file]")!;
  const text = name === "patients" ? (await (await fetch("data/example.json")).json()).file : await (await fetch("sample_hospital.csv")).text();
  const list = new DataTransfer(); list.items.add(new File([text], `sample_${name}.csv`)); box.files = list.files; box.dispatchEvent(new Event("change", { bubbles: true }));
}
const watch = (tell: () => void) => { const o = new MutationObserver(tell); o.observe(document.body, { childList: true, subtree: true }); return () => o.disconnect(); };
const seen = (what: string) => useSyncExternalStore(watch, () => !!document.querySelector(what));

function Bar() {
  const where = useWhere(), lock = seen(".lock"), code = seen("input[name=code]"), file = seen("input[type=file]");
  if (lock) return createPortal(<aside className="keys"><b>Online demo.</b> {code ? <>There is no phone here, so any 6 numbers work. <button onClick={() => type("code", "123456")}>Use 123456</button></> : <>Sign-in is only for show here. Sample keys: {["Owner", "Admin", "Manager", "Care", "Analyst"].map((r) => <button key={r} onClick={() => type("key", `CURA-DEMO-${r}`)}>{r}</button>)}</>}</aside>, document.querySelector(".lock")!);
  if (file) return <aside className="preview"><b>Online demo.</b> No file at hand? <button onClick={() => example(where.startsWith("care") ? "patients" : "hospital")}>Use the example file</button></aside>;
  return null;
}
if (self !== top) document.documentElement.classList.add("framed"); // inside another page, a browser blocks downloads
createRoot(document.getElementById("app")!).render(<><App /><Bar /></>);
