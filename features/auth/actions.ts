"use server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getAppMode } from "@/lib/env";
import { getDemoStore, getStore } from "@/lib/data";
import { DEMO_COOKIE, signDemoToken, verifyDemoToken } from "@/lib/auth/demo-session";
import { clientIp, COUNCIL_COOKIE, getSession, ROLE_COOKIE } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { rateLimit, resetRateLimit } from "@/lib/security/rate-limit";
import { passwordSchema } from "@/lib/security/password-policy";
import { StoreError } from "@/lib/data/store";

export type FormState = { error?: string; ok?: boolean; fieldErrors?: Record<string, string> } | undefined;

const loginSchema = z.object({
  username: z.string().trim().toLowerCase().min(3).max(64).regex(/^[a-z0-9.]+$/),
  password: z.string().min(1).max(128),
  remember: z.boolean(),
});

const GENERIC = "Login yoki parol noto‘g‘ri";
const SESSION_HOURS = 12;
const REMEMBER_DAYS = 30;

export async function loginAction(_: FormState, form: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse({
    username: form.get("username"),
    password: form.get("password"),
    remember: form.get("remember") === "on",
  });
  if (!parsed.success) return { error: GENERIC };
  const { username, password, remember } = parsed.data;
  const ip = (await clientIp()) ?? "unknown";

  // Rate limiting: IP bo'yicha va login bo'yicha
  const byIp = rateLimit(`login:ip:${ip}`, 30, 10 * 60_000);
  const byUser = rateLimit(`login:user:${username}`, 10, 10 * 60_000);
  if (!byIp.ok || !byUser.ok) {
    const min = Math.ceil(Math.max(byIp.retryAfterMs, byUser.retryAfterMs) / 60_000);
    return { error: `Juda ko‘p urinish. ${min} daqiqadan keyin qayta urinib ko‘ring.` };
  }

  let mustChange = false;
  if (getAppMode() === "demo") {
    const store = getDemoStore();
    const res = await store.verifyCredentials(username, password, ip);
    if (!res.ok) return { error: failMessage(res.reason) };
    const h = await headers();
    const rec = await store.createSession(res.profile.id, { ip, user_agent: h.get("user-agent")?.slice(0, 256) ?? null });
    const maxAgeMs = remember ? REMEMBER_DAYS * 864e5 : SESSION_HOURS * 3600e3;
    const jar = await cookies();
    jar.set(DEMO_COOKIE, signDemoToken({ sid: rec.id, uid: res.profile.id, exp: Date.now() + maxAgeMs }), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      ...(remember ? { maxAge: maxAgeMs / 1000 } : {}),
    });
    mustChange = res.profile.must_change_password;
  } else {
    const admin = createSupabaseAdminClient();
    const { data: prof } = await admin
      .from("profiles")
      .select("id, username, auth_email, status, locked_until, failed_attempts, must_change_password")
      .eq("username", username)
      .is("deleted_at", null)
      .maybeSingle();
    if (!prof) return { error: GENERIC };
    if (prof.locked_until && new Date(prof.locked_until) > new Date()) return { error: failMessage("locked") };
    const sb = await createSupabaseServerClient();
    const { error } = await sb.auth.signInWithPassword({ email: prof.auth_email, password });
    if (error) {
      const attempts = (prof.failed_attempts ?? 0) + 1;
      await admin
        .from("profiles")
        .update(attempts >= 5 ? { failed_attempts: 0, locked_until: new Date(Date.now() + 15 * 60_000).toISOString() } : { failed_attempts: attempts })
        .eq("id", prof.id);
      await admin.from("audit_logs").insert({ action: "auth.login.failed", entity_type: "profile", entity_id: prof.id, details: { reason: "invalid" }, ip });
      return { error: GENERIC };
    }
    if (prof.status !== "active") {
      await sb.auth.signOut();
      return { error: failMessage(prof.status) };
    }
    await admin.from("profiles").update({ failed_attempts: 0, locked_until: null, last_login_at: new Date().toISOString() }).eq("id", prof.id);
    await admin.from("audit_logs").insert({ actor_id: prof.id, actor_username: prof.username, action: "auth.login.success", entity_type: "profile", entity_id: prof.id, ip });
    mustChange = prof.must_change_password;
  }

  resetRateLimit(`login:user:${username}`);
  const jar = await cookies();
  jar.delete(ROLE_COOKIE);
  jar.delete(COUNCIL_COOKIE);
  redirect(mustChange ? "/change-password" : "/dashboard");
}

function failMessage(reason: string) {
  if (reason === "locked") return "Ko‘p marta noto‘g‘ri parol kiritilgani sababli hisob 15 daqiqaga vaqtincha bloklandi.";
  if (reason === "blocked") return "Hisob bloklangan. Administratorga murojaat qiling.";
  if (reason === "inactive") return "Hisob faol emas. Administratorga murojaat qiling.";
  return GENERIC;
}

export async function logoutAction() {
  const s = await getSession();
  const jar = await cookies();
  if (getAppMode() === "demo") {
    const p = verifyDemoToken(jar.get(DEMO_COOKIE)?.value);
    if (p) await getDemoStore().revokeSession(p.sid);
    jar.delete(DEMO_COOKIE);
  } else {
    const sb = await createSupabaseServerClient();
    await sb.auth.signOut();
  }
  if (s) {
    await getStore().audit({ actor_id: s.user.id, actor_username: s.user.username, action: "auth.logout", entity_type: "profile", entity_id: s.user.id, council_id: null, details: {}, ip: await clientIp() });
  }
  jar.delete(ROLE_COOKIE);
  jar.delete(COUNCIL_COOKIE);
  redirect("/login");
}

const changeSchema = z
  .object({ current: z.string().min(1, "Joriy parolni kiriting"), next: passwordSchema, confirm: z.string() })
  .refine((v) => v.next === v.confirm, { path: ["confirm"], message: "Parollar mos emas" });

export async function changePasswordAction(_: FormState, form: FormData): Promise<FormState> {
  const s = await getSession();
  if (!s) redirect("/login");
  const parsed = changeSchema.safeParse({ current: form.get("current"), next: form.get("next"), confirm: form.get("confirm") });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
    return { fieldErrors };
  }
  const { current, next } = parsed.data;
  if (!rateLimit(`pwchange:${s.user.id}`, 10, 10 * 60_000).ok) return { error: "Juda ko‘p urinish. Keyinroq urinib ko‘ring." };
  try {
    if (s.mode === "demo") {
      await getDemoStore().changeOwnPassword(s.user.id, current, next);
    } else {
      const sb = await createSupabaseServerClient();
      const admin = createSupabaseAdminClient();
      const { data: prof } = await admin.from("profiles").select("auth_email").eq("id", s.user.id).single();
      const check = await sb.auth.signInWithPassword({ email: prof!.auth_email, password: current });
      if (check.error) return { fieldErrors: { current: "Joriy parol noto‘g‘ri" } };
      if (current === next) return { fieldErrors: { next: "Yangi parol avvalgisidan farq qilishi kerak" } };
      const { error } = await sb.auth.updateUser({ password: next });
      if (error) return { error: error.message };
      await admin.from("profiles").update({ must_change_password: false }).eq("id", s.user.id);
      await admin.from("audit_logs").insert({ actor_id: s.user.id, actor_username: s.user.username, action: "auth.password.changed", entity_type: "profile", entity_id: s.user.id });
    }
  } catch (e) {
    if (e instanceof StoreError) return e.message.includes("Joriy") ? { fieldErrors: { current: e.message } } : { error: e.message };
    throw e;
  }
  redirect("/dashboard");
}

/** Role Switcher: faqat foydalanuvchiga biriktirilgan rol tanlanadi (serverda tekshiriladi) */
export async function switchRoleAction(assignmentId: string) {
  const s = await getSession();
  if (!s) redirect("/login");
  const target = s.assignments.find((a) => a.id === assignmentId);
  if (!target) return { error: "Rol topilmadi" };
  const jar = await cookies();
  jar.set(ROLE_COOKIE, target.id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
  jar.delete(COUNCIL_COOKIE);
  await getStore().audit({ actor_id: s.user.id, actor_username: s.user.username, action: "auth.role.switch", entity_type: "user_role_assignment", entity_id: target.id, council_id: target.council_id, details: { role: target.role }, ip: await clientIp() });
  redirect("/dashboard");
}

/** Council Switcher: faqat ruxsat etilgan kengash tanlanadi */
export async function switchCouncilAction(councilId: string | null) {
  const s = await getSession();
  if (!s) redirect("/login");
  const jar = await cookies();
  if (!councilId) {
    jar.delete(COUNCIL_COOKIE);
  } else {
    if (s.councilIds !== null && !s.councilIds.includes(councilId)) return { error: "Ruxsat yo‘q" };
    jar.set(COUNCIL_COOKIE, councilId, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
  }
  return { ok: true };
}

export async function setLocaleAction(locale: string) {
  if (!["uz", "ru", "en"].includes(locale)) return;
  (await cookies()).set("tsue_locale", locale, { sameSite: "lax", path: "/", maxAge: 365 * 864e2 });
}

export async function markNotificationsReadAction(ids: string[] | "all") {
  const s = await getSession();
  if (!s) return;
  await getStore().markNotificationsRead(s.user.id, ids);
}
