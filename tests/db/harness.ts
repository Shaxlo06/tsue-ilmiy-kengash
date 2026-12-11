// Supabase muhitini PGlite (WASM PostgreSQL) ichida taqlid qiladi va
// supabase/migrations + seed fayllarini haqiqatan bajaradi. RLS testlari uchun.
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { citext } from "@electric-sql/pglite/contrib/citext";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

const SUPABASE_STUB = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth;
create table auth.users (id uuid primary key, email text);
create table auth.sessions (id uuid primary key default gen_random_uuid(), user_id uuid, created_at timestamptz default now(), updated_at timestamptz, user_agent text, ip inet);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create schema storage;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id), name text);
alter table storage.objects enable row level security;
grant usage on schema public, auth, storage to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated;
grant select, insert on storage.objects to authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
`;

export type Db = PGlite & { orgId: string };

export async function createDb(): Promise<Db> {
  const db = new PGlite({ extensions: { pgcrypto, citext, btree_gist } });
  await db.exec(SUPABASE_STUB);
  const dir = path.resolve(__dirname, "../../supabase/migrations");
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".sql")).sort()) {
    try {
      await db.exec(readFileSync(path.join(dir, f), "utf8"));
    } catch (e) {
      throw new Error(`Migratsiya xatosi ${f}: ${(e as Error).message}`);
    }
  }
  const seedDir = path.resolve(__dirname, "../../supabase/seed");
  for (const f of readdirSync(seedDir).filter((x) => x.endsWith(".sql")).sort()) {
    try {
      await db.exec(readFileSync(path.join(seedDir, f), "utf8"));
    } catch (e) {
      throw new Error(`Seed xatosi ${f}: ${(e as Error).message}`);
    }
  }
  const org = await db.query<{ id: string }>("select id from public.organizations where short_name = 'TSUE'");
  return Object.assign(db, { orgId: org.rows[0].id });
}

/** Superuser sifatida foydalanuvchi + rol yaratish (service role ekvivalenti) */
export async function createUser(db: Db, username: string, roles: { role: string; council_id: string | null }[]) {
  const id = randomUUID();
  await db.query("insert into auth.users (id, email) values ($1, $2)", [id, `${username}@test.local`]);
  await db.query(
    "insert into public.profiles (id, organization_id, username, auth_email, full_name, must_change_password) values ($1,$2,$3,$4,$5,false)",
    [id, db.orgId, username, `${username}@test.local`, `Test ${username}`],
  );
  for (const r of roles)
    await db.query("insert into public.user_role_assignments (organization_id, user_id, role, council_id) values ($1,$2,$3,$4)", [db.orgId, id, r.role, r.council_id]);
  return id;
}

/** `authenticated` roli va JWT sub bilan so'rov bajarish (RLS faol) */
export async function asUser<T>(db: Db, userId: string, fn: (tx: Pick<PGlite, "query" | "exec">) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.exec("set local role authenticated");
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [userId]);
    return fn(tx);
  }) as Promise<T>;
}

export async function councilIds(db: Db): Promise<string[]> {
  const r = await db.query<{ id: string }>("select id from public.councils order by number");
  return r.rows.map((x) => x.id);
}
