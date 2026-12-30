// DuckDB, a small database that runs inside your browser. Your file never leaves your computer
import * as duckdb from "@duckdb/duckdb-wasm";

let starting: Promise<duckdb.AsyncDuckDB> | undefined;

async function start() {
  const worker = new Worker("/duckdb/duckdb-browser-eh.worker.js");
  const db = new duckdb.AsyncDuckDB(new duckdb.VoidLogger(), worker);
  await db.instantiate(new URL("/duckdb/duckdb-eh.wasm", location.href).href);
  return db;
}

export async function openCsv(file: File) {
  const db = await (starting ??= start());
  await db.registerFileText("file.csv", await file.text());
  await query("create or replace table hospital as select * from read_csv('file.csv')");
  return (await query<{ column_name: string }>("describe hospital")).map((c) => c.column_name);
}

export async function query<Row>(sql: string): Promise<Row[]> {
  const connection = await (await starting!).connect();
  try {
    return (await connection.query(sql)).toArray().map((row) => row.toJSON() as Row);
  } finally {
    await connection.close();
  }
}

const quoted = (column: string) => `"${column.replaceAll('"', '""')}"`;

export type Week = { week: string; patients: number; days: number };
export function weekly(date: string, patients: string) {
  return query<Week>(`
    select strftime(date_trunc('week', try_cast(${quoted(date)} as date)), '%Y-%m-%d') as week,
           avg(try_cast(${quoted(patients)} as double)) as patients, count(*)::int as days
    from hospital
    where try_cast(${quoted(date)} as date) is not null and try_cast(${quoted(patients)} as double) >= 0
    group by 1 order by 1`);
}
