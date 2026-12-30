"use client";
// Slides in on top of what you were doing, and slides away again. You never leave your screen
import { useEffect, useRef, type ReactNode } from "react";
import { Icon } from "./Icon";

export function Drawer({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!box.current?.open) box.current?.showModal(); }, []);
  return (
    <dialog ref={box} className="drawer paper" aria-label={title} onClose={() => setTimeout(close, 260)} onClick={(e) => { if (e.target === box.current) box.current.close(); }}>
      <div className="row"><h2>{title}</h2><button className="bare" aria-label="Close" onClick={() => box.current?.close()}><Icon name="close" /></button></div>
      {children}
    </dialog>
  );
}
