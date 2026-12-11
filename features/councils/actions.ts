"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { actorOf, AuthorizationError, requirePermission } from "@/lib/auth/session";
import { getStore } from "@/lib/data";
import { StoreError } from "@/lib/data/store";
import { councilSchema, councilSpecialtiesSchema, specialtySchema } from "@/validations/council";

export type ActionResult = { error?: string; fieldErrors?: Record<string, string>; ok?: boolean };

function fail(e: unknown): ActionResult {
  if (e instanceof StoreError || e instanceof AuthorizationError) return { error: e.message };
  console.error(e);
  return { error: "Kutilmagan xatolik yuz berdi" };
}

function fieldErrors(err: z.ZodError): ActionResult {
  const fe: Record<string, string> = {};
  for (const i of err.issues) fe[String(i.path[0] ?? "_")] ??= i.message;
  return { fieldErrors: fe, error: "Formadagi xatolarni tuzating" };
}

export async function createCouncilAction(values: unknown): Promise<ActionResult> {
  let id: string;
  try {
    const s = await requirePermission("councils.manage");
    const parsed = councilSchema.safeParse(values);
    if (!parsed.success) return fieldErrors(parsed.error);
    id = (await getStore().createCouncil(parsed.data, await actorOf(s))).id;
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/councils");
  redirect(`/councils/${id}`);
}

export async function updateCouncilAction(id: string, values: unknown): Promise<ActionResult> {
  try {
    const s = await requirePermission("councils.manage", id);
    const parsed = councilSchema.safeParse(values);
    if (!parsed.success) return fieldErrors(parsed.error);
    await getStore().updateCouncil(z.uuid().parse(id), parsed.data, await actorOf(s));
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/councils");
  redirect(`/councils/${id}`);
}

export async function setCouncilStatusAction(id: string, status: "active" | "archived"): Promise<ActionResult> {
  try {
    const s = await requirePermission("councils.manage", id);
    await getStore().setCouncilStatus(z.uuid().parse(id), z.enum(["active", "archived"]).parse(status), await actorOf(s));
    revalidatePath("/councils");
    revalidatePath(`/councils/${id}`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function setCouncilSpecialtiesAction(id: string, items: unknown): Promise<ActionResult> {
  try {
    const s = await requirePermission("councils.manage", id);
    const parsed = councilSpecialtiesSchema.safeParse(items);
    if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Noto‘g‘ri ma’lumot" };
    await getStore().setCouncilSpecialties(z.uuid().parse(id), parsed.data, await actorOf(s));
    revalidatePath(`/councils/${id}`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function saveSpecialtyAction(id: string | null, values: unknown): Promise<ActionResult> {
  try {
    const s = await requirePermission("specialties.manage");
    const parsed = specialtySchema.safeParse(values);
    if (!parsed.success) return fieldErrors(parsed.error);
    const store = getStore();
    if (id) await store.updateSpecialty(z.uuid().parse(id), parsed.data, await actorOf(s));
    else await store.createSpecialty(parsed.data, await actorOf(s));
    revalidatePath("/specialties");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export async function setSpecialtyStatusAction(id: string, status: "active" | "archived"): Promise<ActionResult> {
  try {
    const s = await requirePermission("specialties.manage");
    await getStore().setSpecialtyStatus(z.uuid().parse(id), z.enum(["active", "archived"]).parse(status), await actorOf(s));
    revalidatePath("/specialties");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
