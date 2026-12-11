import type { Applicant, ApplicantPhase, WorkflowStageDef } from "@/types/domain";

export type ApplicantBucket = ApplicantPhase | "ready" | "defended" | "awaiting_oak" | "approved";

const DONE = new Set(["COMPLETED", "APPROVED"]);

/** Talabgorning dashboard toifalariga tegishliligi (sof funksiya; testlangan). */
export function applicantBuckets(a: Applicant, stages: WorkflowStageDef[]): Set<ApplicantBucket> {
  const result = new Set<ApplicantBucket>();
  const stage = stages.find((s) => s.code === a.current_stage_code);
  if (!stage) return result;
  result.add(stage.phase);

  const order = stage.order;
  const defenseOrder = stages.find((s) => s.code === "DEFENSE")?.order ?? Infinity;
  const votingOrder = stages.find((s) => s.code === "VOTING_DECISION")?.order ?? Infinity;
  const prepOrder = stages.find((s) => s.code === "DEFENSE_PREPARATION")?.order ?? Infinity;

  const ready =
    (order === prepOrder && DONE.has(a.current_stage_status)) ||
    (order === defenseOrder && ["NOT_STARTED", "SCHEDULED"].includes(a.current_stage_status));
  if (ready) result.add("ready");

  const defended = order > votingOrder || (order === votingOrder && DONE.has(a.current_stage_status));
  if (defended) result.add("defended");

  if (stage.phase === "oak" && !a.oak_approved) result.add("awaiting_oak");
  if (a.oak_approved) result.add("approved");
  return result;
}

export function progressPercent(a: Applicant, stages: WorkflowStageDef[]): number {
  const mandatory = stages.filter((s) => s.mandatory);
  if (!mandatory.length) return 0;
  const stage = stages.find((s) => s.code === a.current_stage_code);
  if (!stage) return 0;
  const done = mandatory.filter(
    (s) => s.order < stage.order || (s.order === stage.order && DONE.has(a.current_stage_status)),
  ).length;
  return Math.round((done / mandatory.length) * 100);
}

export const BUCKET_LABELS: Record<ApplicantBucket, string> = {
  registration: "Ro‘yxatga olish",
  expertise: "Ekspertizada",
  seminar: "Seminar jarayonida",
  preparation: "Himoyaga tayyorgarlik",
  defense: "Himoya bosqichida",
  oak: "OAK bosqichida",
  archive: "Arxivda",
  ready: "Himoyaga tayyor",
  defended: "Himoya qilgan",
  awaiting_oak: "OAK tasdig‘ini kutmoqda",
  approved: "Ilmiy daraja tasdiqlangan",
};
