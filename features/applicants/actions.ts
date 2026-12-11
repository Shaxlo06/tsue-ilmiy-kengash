"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { actorOf, AuthorizationError, requirePermission, requireSession } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getStore } from "@/lib/data";
import { StoreError } from "@/lib/data/store";
import { suggestUsername } from "@/lib/security/username";
import { advanceSchema, applicantSchema, checkSchema, returnSchema, stagePatchSchema } from "@/validations/applicant";

export type ApplicantActionResult = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  applicantId?: string;
  /** Faqat yangi hisob yaratilganda, bir marta */
  account?: { username: string; tempPassword: string };
};

function fail(e: unknown): ApplicantActionResult {
  if (e instanceof StoreError || e instanceof AuthorizationError) return { error: e.message };
  console.error(e);
  return { error: "Kutilmagan xatolik yuz berdi" };
}

function fieldErrors(err: z.ZodError): ApplicantActionResult {
  const fe: Record<string, string> = {};
  for (const i of err.issues) fe[String(i.path[0] ?? "_")] ??= i.message;
  return { fieldErrors: fe, error: "Formadagi xatolarni tuzating" };
}

/** Talabgorning kengashini aniqlab, shu kengash bo'yicha ruxsatni tekshiradi */
async function authorizeApplicant(id: string) {
  const applicantId = z.uuid().parse(id);
  const s = await requireSession();
  const a = await getStore().getApplicant(applicantId);
  if (!a || (s.councilIds !== null && !s.councilIds.includes(a.council_id))) throw new StoreError("Talabgor topilmadi", "NOT_FOUND");
  const session = await requirePermission("applicants.manage", a.council_id);
  return { s: session, a, actor: await actorOf(session) };
}

function refresh(id?: string) {
  revalidatePath("/applicants");
  revalidatePath("/dashboard");
  if (id) revalidatePath(`/applicants/${id}`);
}

export async function createApplicantAction(values: unknown, createAccount: boolean): Promise<ApplicantActionResult> {
  try {
    const parsed = applicantSchema.safeParse(values);
    if (!parsed.success) return fieldErrors(parsed.error);
    const s = await requirePermission("applicants.manage", parsed.data.council_id);
    const store = getStore();
    const actor = await actorOf(s);
    let account: ApplicantActionResult["account"];
    let profileId: string | null = null;
    // Hisob yaratish — faqat users.manage huquqi bo'lsa (ochiq ro'yxatdan o'tish yo'q)
    if (createAccount) {
      if (!can(s.active, "users.manage")) throw new AuthorizationError("Hisob yaratish uchun “Foydalanuvchilarni boshqarish” huquqi kerak");
      const taken = new Set((await store.listUsers()).map((u) => u.username));
      const username = suggestUsername({ role: "APPLICANT", degree: parsed.data.degree_type, taken });
      const { profile, tempPassword } = await store.createUser(
        { username, full_name: parsed.data.full_name, email: null, phone: null, academic_degree: null, academic_title: null, position: "Talabgor" },
        actor,
      );
      await store.addAssignment(profile.id, "APPLICANT", parsed.data.council_id, actor);
      profileId = profile.id;
      account = { username, tempPassword };
    }
    try {
      const a = await store.createApplicant({ ...parsed.data, profile_id: profileId }, actor);
      refresh();
      return { ok: true, applicantId: a.id, account };
    } catch (e) {
      if (account) return { ...fail(e), account, error: `Hisob yaratildi, lekin talabgor ro‘yxatga olinmadi: ${(e as Error).message}` };
      throw e;
    }
  } catch (e) {
    return fail(e);
  }
}

export async function updateApplicantAction(id: string, values: unknown): Promise<ApplicantActionResult> {
  try {
    const { a, actor } = await authorizeApplicant(id);
    const parsed = applicantSchema.safeParse({ ...(values as object), council_id: a.council_id });
    if (!parsed.success) return fieldErrors(parsed.error);
    const { council_id: _ignored, ...rest } = parsed.data;
    void _ignored;
    await getStore().updateApplicant(a.id, rest, actor);
    refresh(a.id);
    return { ok: true, applicantId: a.id };
  } catch (e) {
    return fail(e);
  }
}

export async function setCheckAction(id: string, values: unknown): Promise<ApplicantActionResult> {
  try {
    const { a, actor } = await authorizeApplicant(id);
    const parsed = checkSchema.safeParse(values);
    if (!parsed.success) return fieldErrors(parsed.error);
    await getStore().setRequirementCheck(a.id, parsed.data.code, parsed.data.status, parsed.data.comment, actor);
    refresh(a.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function updateStageAction(id: string, values: unknown): Promise<ApplicantActionResult> {
  try {
    const { a, actor } = await authorizeApplicant(id);
    const parsed = stagePatchSchema.safeParse(values);
    if (!parsed.success) return fieldErrors(parsed.error);
    await getStore().updateCurrentStage(a.id, parsed.data, actor);
    refresh(a.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function advanceStageAction(id: string, values: unknown): Promise<ApplicantActionResult> {
  try {
    const { a, actor } = await authorizeApplicant(id);
    const parsed = advanceSchema.safeParse(values);
    if (!parsed.success) return fieldErrors(parsed.error);
    await getStore().advanceStage(a.id, parsed.data, actor);
    refresh(a.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function returnStageAction(id: string, values: unknown): Promise<ApplicantActionResult> {
  try {
    const { a, actor } = await authorizeApplicant(id);
    const parsed = returnSchema.safeParse(values);
    if (!parsed.success) return fieldErrors(parsed.error);
    await getStore().returnStage(a.id, { toStageCode: parsed.data.to_stage_code, reason: parsed.data.reason }, actor);
    refresh(a.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
