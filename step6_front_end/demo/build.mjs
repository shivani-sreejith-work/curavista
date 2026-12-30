// Makes the online demo in the folder demo_site. It is a normal website without a back end, so any free host can show it
import { build } from "esbuild";
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const O = resolve("demo_site"), swap = { "@/lib/ask": "ask.ts", "./ask": "ask.ts", "@/lib/duckdb": "csv.ts" };
rmSync(O, { recursive: true, force: true }); mkdirSync(O, { recursive: true });
await build({ entryPoints: ["demo/main.tsx"], bundle: true, splitting: true, format: "esm", outdir: O + "/app", jsx: "automatic", minify: true, target: "es2022", define: { "process.env.NODE_ENV": '"production"' }, loader: { ".woff2": "file", ".woff": "file" }, alias: { "@": resolve(".") },
  plugins: [{ name: "swap", setup(b) { b.onResolve({ filter: /^(@\/lib|\.)\/(ask|duckdb)$/ }, (a) => ({ path: resolve("demo", swap[a.path]) })); } }] });
cpSync("demo/data", O + "/data", { recursive: true }); for (const f of ["sample_hospital.csv", "sample_patients.csv"]) cpSync("public/" + f, `${O}/${f}`);
writeFileSync(O + "/index.html", `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Curavista demo</title>
<meta name="claude:search" content="Curavista, a clickable demo of a hospital staff planning app. Light up a hospital by filling the weeks that are short of nurses, clear a waiting room of made-up patients, and check how good the forecast is. Dark green and brown drawings, with a guide called Mira. Also known as a rota planner or staffing app.">
<meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="app/main.css">
<style>.framed :is(.saves, a[download]), .framed p:has(> a[download]) { display: none !important; }
.preview { position: fixed; z-index: 8; left: 50%; bottom: 10px; translate: -50%; display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 4px 8px; width: max-content; max-width: calc(100vw - 20px); padding: 8px 14px; border-radius: 8px; background: #11241d; color: #f7efe3; font-size: 15px; box-shadow: 0 4px 24px rgb(0 0 0 / 0.4); }
.keys { order: 9; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; padding: 12px 14px; border: 2px dashed #b8713c; border-radius: 6px; font-size: 15px; } .keys button { min-height: 38px; padding: 4px 12px; background: #173f34; color: #f7efe3; }
.preview button { min-height: 36px; padding: 4px 11px; background: #2c6a58; } @media (max-width: 860px) { .shell ~ .preview { bottom: 74px; } }</style></head>
<body><div id="app"></div><script type="module" src="app/main.js"></script></body></html>`);
