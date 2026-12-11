// Supabase PostgreSQL'ga migratsiya va seed'larni tartib bilan qo'llaydi.
// Ishlatish: npm run db:migrate   (.env.local da SUPABASE_DB_URL kerak)
// Har bir fayl bir marta bajariladi (public._app_migrations jadvalida qayd etiladi).
// Hech narsa o'chirmaydi; xato bo'lsa fayl tranzaksiyasi to'liq bekor qilinadi.
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import pg from "pg";

const url = process.env.SUPABASE_DB_URL;
if (!url) {
  console.error("SUPABASE_DB_URL topilmadi (.env.local). Supabase → Project Settings → Database → Connection string (URI, Session pooler).");
  process.exit(1);
}
const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
await client.connect();
await client.query("create table if not exists public._app_migrations (name text primary key, applied_at timestamptz not null default now())");
await client.query("alter table public._app_migrations enable row level security");
const done = new Set((await client.query("select name from public._app_migrations")).rows.map((r) => r.name));

const root = path.resolve(import.meta.dirname, "../supabase");
const files = [
  ...readdirSync(path.join(root, "migrations")).filter((f) => f.endsWith(".sql")).sort().map((f) => `migrations/${f}`),
  ...readdirSync(path.join(root, "seed")).filter((f) => f.endsWith(".sql")).sort().map((f) => `seed/${f}`),
];
let applied = 0;
for (const f of files) {
  if (done.has(f)) continue;
  process.stdout.write(`→ ${f} ... `);
  try {
    await client.query("begin");
    await client.query(readFileSync(path.join(root, f), "utf8"));
    await client.query("insert into public._app_migrations (name) values ($1)", [f]);
    await client.query("commit");
    console.log("OK");
    applied++;
  } catch (e) {
    await client.query("rollback");
    console.log("XATO");
    console.error(e.message);
    await client.end();
    process.exit(1);
  }
}
console.log(applied ? `${applied} ta fayl qo‘llandi.` : "Baza allaqachon yangilangan.");
await client.end();
