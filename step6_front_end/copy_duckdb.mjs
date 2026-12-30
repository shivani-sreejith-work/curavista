// Copies DuckDB into the website, so your CSV is read on your own computer. Runs before "npm run build"
import { copyFileSync, mkdirSync } from "node:fs";

mkdirSync("public/duckdb", { recursive: true });
for (const file of ["duckdb-eh.wasm", "duckdb-browser-eh.worker.js"])
  copyFileSync(`node_modules/@duckdb/duckdb-wasm/dist/${file}`, `public/duckdb/${file}`);
