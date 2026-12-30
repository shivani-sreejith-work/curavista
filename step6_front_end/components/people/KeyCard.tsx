"use client";
// A new key, shown once. Copy it and give it to the right person
import { useState } from "react";
import { Drawer } from "../shared/Drawer";
import { Icon } from "../shared/Icon";

export function KeyCard({ name, value, close }: { name: string; value: string; close: () => void }) {
  const [copied, setCopied] = useState("");
  return (
    <Drawer title={`A key for ${name}`} close={close}>
      <div className="key-card"><Icon name="lock" size={40} /><code>{value}</code></div>
      <button className="go" onClick={() => navigator.clipboard.writeText(value).then(() => setCopied("Copied"), () => setCopied("Please select the key and copy it"))}>Copy the key</button>
      {copied && <p role="status">{copied}</p>}
      <p>It is shown only now. If it gets lost, stop it and make a new one.</p>
    </Drawer>
  );
}
