import { z } from "zod";
import { MANUAL_STATUSES, MIN_REASON } from "@/features/workflow/engine";

const opt = (max: number) => z.string().trim().max(max).transform((v) => v || null);
const isoDate = z.union([z.literal(""), z.iso.date("Sana noto‘g‘ri")]).transform((v) => v || null);

export const applicantSchema = z.object({
  council_id: z.uuid("Kengashni tanlang"),
  full_name: z.string().trim().min(5, "F.I.Sh. to‘liq kiriting").max(200),
  birth_date: isoDate,
  degree_type: z.enum(["PHD", "DSC"], "Darajani tanlang"),
  specialty_id: z.uuid("Ixtisoslikni tanlang"),
  dissertation_title: z.string().trim().min(10, "Dissertatsiya mavzusi kamida 10 belgi").max(500),
  supervisor_name: opt(200),
  performing_organization: opt(300),
});
export type ApplicantFormValues = z.input<typeof applicantSchema>;

export const stagePatchSchema = z.object({
  status: z.enum(MANUAL_STATUSES),
  deadline: isoDate,
  responsible_id: z.union([z.literal(""), z.uuid()]).transform((v) => v || null),
  comment: opt(1000),
});

export const checkSchema = z.object({
  code: z.string().regex(/^[A-Z_]+$/),
  status: z.enum(["pending", "approved", "returned"]),
  comment: opt(500),
});

export const advanceSchema = z.object({
  exception: z.boolean(),
  reason: opt(1000),
}).refine((v) => !v.exception || (v.reason?.length ?? 0) >= MIN_REASON, { message: `Istisno sababi kamida ${MIN_REASON} belgi`, path: ["reason"] });

export const returnSchema = z.object({
  to_stage_code: z.string().regex(/^[A-Z_]+$/, "Bosqichni tanlang"),
  reason: z.string().trim().min(MIN_REASON, `Sabab kamida ${MIN_REASON} belgi`).max(1000),
});
