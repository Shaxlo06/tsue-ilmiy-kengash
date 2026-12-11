#!/usr/bin/env node
// Birinchi Super Admin hisobini xavfsiz yaratish (faqat server/CLI muhitida).
// Foydalanish:
//   node --env-file=.env.local scripts/bootstrap-superadmin.mjs --username superadmin --name "F.I.Sh." [--email x@tsue.uz]
// - Parol kriptografik tasodifiy (20 belgi), faqat terminalga BIR MARTA chiqariladi.
// - Agar SUPER_ADMIN allaqachon mavjud bo'lsa, skript to'xtaydi (qayta ishga tushirishdan himoya).
// - Birinchi kirishda parolni o'zgartirish majburiy.
import { createClient } from "@supabase/supabase-js";
import { randomInt } from "node:crypto";

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, v, i, arr) => (v.startsWith("--") ? [...acc, [v.slice(2), arr[i + 1]]] : acc), []));
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("NEXT_PUBLIC_SUPABASE_URL va SUPABASE_SERVICE_ROLE_KEY talab qilinadi (.env.local).");
  process.exit(1);
}
const username = (args.username ?? "superadmin").toLowerCase();
const fullName = args.name;
if (!fullName || fullName.length < 3) {
  console.error('--name "F.I.Sh." majburiy');
  process.exit(1);
}
if (!/^[a-z][a-z0-9]*(\.[a-z0-9]+)*$/.test(username)) {
  console.error("Login formati noto‘g‘ri");
  process.exit(1);
}

const sb = createClient(url, key, { auth: { persistSession: false } });

const { count, error: cErr } = await sb.from("user_role_assignments").select("id", { count: "exact", head: true }).eq("role", "SUPER_ADMIN").eq("is_active", true);
if (cErr) throw cErr;
if (count && count > 0) {
  console.error("Super Admin allaqachon mavjud. Qo‘shimcha adminlarni ilova orqali yarating.");
  process.exit(2);
}

const sets = ["abcdefghijkmnpqrstuvwxyz", "ABCDEFGHJKLMNPQRSTUVWXYZ", "23456789", "!@#$%^&*-_=+?"];
const all = sets.join("");
const chars = sets.map((s) => s[randomInt(s.length)]);
while (chars.length < 20) chars.push(all[randomInt(all.length)]);
for (let i = chars.length - 1; i > 0; i--) { const j = randomInt(i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
const password = chars.join("");

const { data: org, error: oErr } = await sb.from("organizations").select("id").eq("short_name", "TSUE").single();
if (oErr) throw new Error("Tashkilot topilmadi — avval supabase/seed/0001_initial_config.sql ni bajaring.");

const email = args.email ?? `${username}@${process.env.AUTH_INTERNAL_EMAIL_DOMAIN ?? "users.ilmiykengash.internal"}`;
const { data: created, error: uErr } = await sb.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { username } });
if (uErr) throw uErr;
const id = created.user.id;
try {
  const p = await sb.from("profiles").insert({ id, organization_id: org.id, username, auth_email: email, full_name: fullName, email: args.email ?? null, must_change_password: true });
  if (p.error) throw p.error;
  const r = await sb.from("user_role_assignments").insert({ organization_id: org.id, user_id: id, role: "SUPER_ADMIN" });
  if (r.error) throw r.error;
  await sb.from("audit_logs").insert({ action: "bootstrap.super_admin", entity_type: "profile", entity_id: id, actor_username: "bootstrap-script" });
} catch (e) {
  await sb.auth.admin.deleteUser(id);
  throw e;
}
console.log("\nSuper Admin yaratildi.");
console.log(`  Login : ${username}`);
console.log(`  Parol : ${password}`);
console.log("\nParol faqat hozir ko‘rsatildi va hech qayerda saqlanmaydi. Birinchi kirishda o‘zgartirish majburiy.\n");
