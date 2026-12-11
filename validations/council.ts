import { z } from "zod";

const optDate = z.union([z.literal(""), z.iso.date("Sana noto‘g‘ri")]).transform((v) => v || null);
const optId = z.union([z.literal(""), z.uuid()]).transform((v) => v || null);
const optText = (max: number) => z.string().trim().max(max).transform((v) => v || null);

export const councilSchema = z
  .object({
    number: z.coerce.number().int("Butun son kiriting").min(1, "Raqam 1 dan katta bo‘lishi kerak").max(999),
    code: z.string().trim().min(3, "Kengash shifrini kiriting").max(64).regex(/^[A-Za-z0-9./\-]+$/, "Shifrda faqat harf, raqam, nuqta, / va - bo‘lishi mumkin"),
    name: z.string().trim().min(3, "Kengash nomini kiriting").max(200),
    oak_decision_number: optText(64),
    oak_decision_date: optDate,
    term_start: optDate,
    term_end: optDate,
    chair_id: optId,
    deputy_chair_id: optId,
    secretary_id: optId,
    is_one_time: z.boolean(),
    degree_phd: z.boolean(),
    degree_dsc: z.boolean(),
    config_verified: z.boolean(),
  })
  .refine((v) => v.degree_phd || v.degree_dsc, { path: ["degree_phd"], message: "Kamida bitta vakolat (PhD yoki DSc) tanlang" })
  .refine((v) => !v.term_start || !v.term_end || v.term_start <= v.term_end, { path: ["term_end"], message: "Tugash sanasi boshlanish sanasidan keyin bo‘lishi kerak" })
  .refine((v) => !v.config_verified || (v.oak_decision_number && v.oak_decision_date), { path: ["config_verified"], message: "Tasdiqlash uchun OAK qarori raqami va sanasi kiritilishi shart" })
  .refine((v) => new Set([v.chair_id, v.deputy_chair_id, v.secretary_id].filter(Boolean)).size === [v.chair_id, v.deputy_chair_id, v.secretary_id].filter(Boolean).length, { path: ["secretary_id"], message: "Rais, o‘rinbosar va kotib turli shaxslar bo‘lishi kerak" });

export type CouncilFormValues = z.input<typeof councilSchema>;

export const councilSpecialtiesSchema = z
  .array(z.object({ specialty_id: z.uuid(), kind: z.enum(["permanent", "one_time"]), degree_phd: z.boolean(), degree_dsc: z.boolean() }))
  .max(50)
  .refine((items) => items.every((i) => i.degree_phd || i.degree_dsc), "Har bir ixtisoslik uchun kamida bitta daraja tanlang");

export const specialtySchema = z.object({
  code: z.string().trim().regex(/^\d{2}\.\d{2}\.\d{2}$/, "Shifr formati: 08.00.07"),
  name: z.string().trim().min(3, "Nomini kiriting").max(200),
});
