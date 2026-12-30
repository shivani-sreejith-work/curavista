"use client";
// Signing in, one question at a time: your key, then the 6 numbers from your phone if your job needs them
import { useState } from "react";
import type { Step, Who } from "@/lib/api";
import { siteName } from "@/lib/site";
import { Icon } from "../shared/Icon";
import { useMemory } from "../shared/Memory";

export function Lock() {
  const { signIn, comeIn } = useMemory();
  const [key, setKey] = useState("");
  const [step, setStep] = useState<Step>({});
  const [message, setMessage] = useState("");
  async function open(form: FormData) {
    const typed = String(form.get("key") ?? key);
    setMessage("Checking…");
    try { setKey(typed); setStep(await signIn(typed, form.get("code")?.toString())); setMessage(""); } catch (e) { setMessage((e as Error).message); }
  }
  const submit = { onSubmit: (e: React.FormEvent<HTMLFormElement>) => { e.preventDefault(); open(new FormData(e.currentTarget)); } };
  const back = <button type="button" className="bare" onClick={() => { setStep({}); setMessage(""); }}>Use another key</button>;

  if (step.spare_codes) return (
    <div className="stage-in" key="spare">
      <h1>Keep these spare codes</h1>
      <p>Lost your phone? One of these lets you in, once. Write them down now, because I show them only here.</p>
      <ul className="spare">{step.spare_codes.map((c) => <li key={c}><code>{c}</code></li>)}</ul>
      <button className="go" onClick={() => comeIn(step as Who)}><Icon name="check" />I have saved them</button>
    </div>
  );
  if (step.needs) return (
    <form className="stage-in" key="code" {...submit}>
      <h1>{step.needs === "setup" ? "Connect your phone" : "Check your phone"}</h1>
      {step.picture ? <>
        <p>Scan this with an authenticator app, such as Google or Microsoft Authenticator. Your job can change a lot, so a key alone is not enough.</p>
        <img className="scan" src={step.picture} alt="Code to scan with your authenticator app" />
        <details><summary>Can’t scan it?</summary><code>{step.secret}</code></details>
      </> : <p>Open your authenticator app. Lost your phone? Type one of your spare codes.</p>}
      <label>The 6 numbers in the app<input name="code" required maxLength={10} autoComplete="one-time-code" autoFocus /></label>
      <div className="row"><button className="go"><Icon name="lock" />Open</button>{back}</div>
      <p role="status">{message}</p>
    </form>
  );
  return (
    <form className="stage-in" key="key" {...submit}>
      <h1>Welcome to {siteName}. I’m Mira</h1>
      <p>I show you which weeks will be short of staff, and help you fix them.</p>
      <label>Your access key<input name="key" defaultValue={key} required maxLength={100} placeholder="CURA-····-····-····-····" autoComplete="off" autoCapitalize="characters" spellCheck={false} /></label>
      <button className="go"><Icon name="lock" />Open</button>
      <p role="status">{message || "Your hospital gives you a key. It opens the screen for your job."}</p>
    </form>
  );
}
