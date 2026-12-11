"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { actorOf, AuthorizationError, requirePermission } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { StoreError } from "@/lib/data/store";
import { assignmentSchema, userSchema } from "@/validations/user";
import { suggestUsername } from "@/lib/security/username";
import { shortCouncilCode } from "@/features/councils/initial-config";
import { ROLES } from "@/types/domain";

type Result = { error?: string; fieldErrors?: Record<string, string>; ok?: boolean };

function fail(e: unknown): Result {
  if (e instanceof StoreError || e instanceof AuthorizationError) return { error: e.message };
  console.error(e);
  return { error: "Kutilmagan xatolik yuz berdi" };
}

/** Hisob yaratish. Vaqtinchalik parol FAQAT shu javobda bir marta qaytariladi va hech qayerda saqlanmaydi. */
export async function createUserAction(values: unknown, initialRole?: unknown): Promise<Result & { tempPassword?: string; userId?: string }> {
  try {
    const s = await requirePermission("users.manage");
    const parsed = userSchema.safeParse(values);
    if (!parsed.success) {
      const fe: Record<string, string> = {};
      for (const i of parsed.error.issues) fe[String(i.path[0])] ??= i.message;
      return { fieldErrors: fe, error: "Formadagi xatolarni tuzating" };
    }
    const store = getStore();
    const actor = await actorOf(s);
    const role = initialRole ? assignmentSchema.omit({ user_id: true }).safeParse(initialRole) : null;
    if (role && !role.success) return { error: "Rol yoki kengash noto‘g‘ri tanlangan" };
    const { profile, tempPassword } = await store.createUser(parsed.data, actor);
    if (role?.success) {
      try {
        await store.addAssignment(profile.id, role.data.role, role.data.council_id, actor);
      } catch (e) {
        revalidatePath("/users");
        return { tempPassword, userId: profile.id, error: `Hisob yaratildi, lekin rol biriktirilmadi: ${(e as Error).message}` };
      }
    }
    revalidatePath("/users");
    return { ok: true, tempPassword, userId: profile.id };
  } catch (e) {
    return fail(e);
  }
}

export async function suggestUsernameAction(role: string, councilId: string | null, degree?: "PHD" | "DSC"): Promise<string | null> {
  await requirePermission("users.manage");
  const r = z.enum(ROLES).safeParse(role);
  if (!r.success) return null;
  const store = getStore();
  const [users, council] = await Promise.all([store.listUsers(), councilId ? store.getCouncil(councilId) : null]);
  return suggestUsername({ role: r.data, councilShortCode: council ? shortCouncilCode(council.code) : null, degree, taken: new Set(users.map((u) => u.username)) });
}

export async function updateUserAction(id: string, values: unknown): Promise<Result> {
  try {
    const s = await requirePermission("users.manage");
    const parsed = userSchema.omit({ username: true }).safeParse(values);
    if (!parsed.success) {
      const fe: Record<string, string> = {};
      for (const i of parsed.error.issues) fe[String(i.path[0])] ??= i.message;
      return { fieldErrors: fe, error: "Formadagi xatolarni tuzating" };
    }
    await getStore().updateUser(z.uuid().parse(id), parsed.data, await actorOf(s));
    revalidatePath(`/users/${id}`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function setUserStatusAction(id: string, status: "active" | "inactive" | "blocked"): Promise<Result> {
  try {
    const s = await requirePermission("users.manage");
    await getStore().setUserStatus(z.uuid().parse(id), z.enum(["active", "inactive", "blocked"]).parse(status), await actorOf(s));
    revalidatePath(`/users/${id}`);
    revalidatePath("/users");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function unlockUserAction(id: string): Promise<Result> {
  try {
    const s = await requirePermission("users.manage");
    await getStore().unlockUser(z.uuid().parse(id), await actorOf(s));
    revalidatePath(`/users/${id}`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function resetPasswordAction(id: string): Promise<Result & { tempPassword?: string }> {
  try {
    const s = await requirePermission("users.manage");
    const tempPassword = await getStore().resetPassword(z.uuid().parse(id), await actorOf(s));
    revalidatePath(`/users/${id}`);
    return { ok: true, tempPassword };
  } catch (e) {
    return fail(e);
  }
}

export async function forcePasswordChangeAction(id: string): Promise<Result> {
  try {
    const s = await requirePermission("users.manage");
    await getStore().forcePasswordChange(z.uuid().parse(id), await actorOf(s));
    revalidatePath(`/users/${id}`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function revokeSessionsAction(id: string): Promise<Result> {
  try {
    const s = await requirePermission("users.manage");
    await getStore().revokeSessions(z.uuid().parse(id), await actorOf(s));
    revalidatePath(`/users/${id}`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function addAssignmentAction(values: unknown): Promise<Result> {
  try {
    const parsed = assignmentSchema.safeParse(values);
    if (!parsed.success) return { error: "Rol yoki kengash noto‘g‘ri tanlangan" };
    const s = await requirePermission("users.manage");
    await getStore().addAssignment(parsed.data.user_id, parsed.data.role, parsed.data.council_id, await actorOf(s));
    revalidatePath(`/users/${parsed.data.user_id}`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function removeAssignmentAction(userId: string, assignmentId: string): Promise<Result> {
  try {
    const s = await requirePermission("users.manage");
    await getStore().removeAssignment(z.uuid().parse(assignmentId), await actorOf(s));
    revalidatePath(`/users/${userId}`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
