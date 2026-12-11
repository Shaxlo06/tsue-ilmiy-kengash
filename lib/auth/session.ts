import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { Profile, RoleAssignment } from "@/types/domain";
import { getAppMode } from "@/lib/env";
import { getDemoStore, getStore } from "@/lib/data";
import { DEMO_COOKIE, verifyDemoToken } from "./demo-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { accessibleCouncilIds, can, ROLE_PERMISSIONS, type Permission } from "./permissions";
import type { Actor } from "@/lib/data/store";

export const ROLE_COOKIE = "tsue_active_role";
export const COUNCIL_COOKIE = "tsue_active_council";

export interface SessionContext {
  user: Profile;
  assignments: RoleAssignment[];
  active: RoleAssignment;
  permissions: readonly Permission[];
  /** Faol rol ko'ra oladigan kengashlar (null = barchasi) */
  councilIds: string[] | null;
  /** Council Switcher tanlovi (global rollar uchun ixtiyoriy filtr) */
  selectedCouncilId: string | null;
  mode: "demo" | "supabase";
  sessionId: string | null;
}

async function currentUserId(): Promise<{ userId: string; sessionId: string | null } | null> {
  if (getAppMode() === "demo") {
    const jar = await cookies();
    const payload = verifyDemoToken(jar.get(DEMO_COOKIE)?.value);
    if (!payload) return null;
    const rec = await getDemoStore().getSession(payload.sid);
    if (!rec || rec.revoked_at || rec.user_id !== payload.uid) return null;
    return { userId: payload.uid, sessionId: payload.sid };
  }
  const sb = await createSupabaseServerClient();
  const { data } = await sb.auth.getUser(); // JWT server tomonida tekshiriladi
  return data.user ? { userId: data.user.id, sessionId: null } : null;
}

/** Joriy sessiya (so'rov doirasida keshlanadi). Faol bo'lmagan hisob => null. */
export const getSession = cache(async (): Promise<SessionContext | null> => {
  const ids = await currentUserId();
  if (!ids) return null;
  const store = getStore();
  const user = await store.getUser(ids.userId);
  if (!user || user.status !== "active") return null;
  const assignments = (await store.listAssignments(user.id)).filter((a) => a.is_active);
  if (!assignments.length) return null;

  const jar = await cookies();
  const wanted = jar.get(ROLE_COOKIE)?.value;
  const active = assignments.find((a) => a.id === wanted) ?? sortAssignments(assignments)[0];
  const councilIds = accessibleCouncilIds(active);
  const rawCouncil = jar.get(COUNCIL_COOKIE)?.value ?? null;
  const selectedCouncilId =
    rawCouncil && (councilIds === null || councilIds.includes(rawCouncil)) ? rawCouncil : councilIds?.length === 1 ? councilIds[0] : null;

  return {
    user,
    assignments,
    active,
    permissions: ROLE_PERMISSIONS[active.role],
    councilIds,
    selectedCouncilId,
    mode: store.mode,
    sessionId: ids.sessionId,
  };
});

const ROLE_ORDER = ["SUPER_ADMIN", "UNIVERSITY_ADMIN", "COUNCIL_CHAIR", "DEPUTY_CHAIR", "SCIENTIFIC_SECRETARY", "COUNCIL_MEMBER", "SEMINAR_MEMBER", "SUPERVISOR", "REVIEWER", "APPLICANT"];
export function sortAssignments(list: RoleAssignment[]) {
  return [...list].sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role));
}

/** Sahifalar uchun: sessiya yo'q => /login, parolni o'zgartirish majburiy => /change-password */
export async function requireSession(opts: { allowPasswordChange?: boolean } = {}): Promise<SessionContext> {
  const s = await getSession();
  if (!s) redirect("/login");
  if (s.user.must_change_password && !opts.allowPasswordChange) redirect("/change-password");
  return s;
}

export class AuthorizationError extends Error {
  constructor(message = "Bu amal uchun ruxsat yo‘q") {
    super(message);
  }
}

/** Server action / route handler uchun: ruxsat bo'lmasa xato tashlaydi. */
export async function requirePermission(permission: Permission, councilId?: string | null): Promise<SessionContext> {
  const s = await getSession();
  if (!s) throw new AuthorizationError("Sessiya tugagan. Qayta kiring.");
  if (s.user.must_change_password) throw new AuthorizationError("Avval parolni o‘zgartiring.");
  if (!can(s.active, permission, councilId)) {
    await getStore().audit({
      actor_id: s.user.id,
      actor_username: s.user.username,
      action: "authz.denied",
      entity_type: "permission",
      entity_id: null,
      council_id: councilId ?? null,
      details: { permission, role: s.active.role },
      ip: await clientIp(),
    });
    throw new AuthorizationError();
  }
  return s;
}

/** Sahifa darajasida: ruxsat yo'q => 403 sahifasi */
export async function requirePagePermission(permission: Permission, councilId?: string | null) {
  const s = await requireSession();
  if (!can(s.active, permission, councilId)) redirect("/forbidden");
  return s;
}

export async function clientIp(): Promise<string | null> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null;
}

export async function actorOf(s: SessionContext): Promise<Actor> {
  return { id: s.user.id, username: s.user.username, ip: await clientIp() };
}
