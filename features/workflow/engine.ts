// WORKFLOW ENGINE — sof funksiyalar (I/O yo'q, testlangan: tests/unit/workflow-engine.test.ts).
// Xuddi shu qoidalar production'da SQL darajasida majburiy: supabase/migrations/0011_workflow_engine.sql
//   1. Keyingi bosqichga o'tish — joriy bosqichning barcha majburiy bandlari "approved" bo'lsa.
//   2. Istisno — faqat sabab bilan (>= 10 belgi); o'tish tarixda is_exception=true bilan qoladi.
//   3. Ortga qaytarish — faqat oldingi bosqichga va sabab bilan; maqsad bosqich REVISION_REQUIRED.
//   4. Muddati o'tgan bosqich holati hisoblashda OVERDUE (saqlangan holat o'zgarmaydi).
import type {
  ApplicantDetail,
  ApplicantStageState,
  RequirementCheck,
  StageRequirement,
  StageTransition,
  WorkflowStageDef,
  WorkflowStatus,
} from "@/types/domain";

export class WorkflowError extends Error {
  constructor(message: string, public code: "REQUIREMENTS_MISSING" | "REASON_REQUIRED" | "INVALID" = "INVALID") {
    super(message);
  }
}

export const DONE_STATUSES: ReadonlySet<WorkflowStatus> = new Set(["COMPLETED", "APPROVED"]);

/** Kotib qo'lda o'rnatishi mumkin bo'lgan holatlar. COMPLETED — faqat "keyingi bosqich" orqali; OVERDUE — avtomatik. */
export const MANUAL_STATUSES = ["IN_PROGRESS", "SUBMITTED", "UNDER_REVIEW", "REVISION_REQUIRED", "RESUBMITTED", "SCHEDULED", "REJECTED"] as const;
export type ManualStatus = (typeof MANUAL_STATUSES)[number];

const ACTIVE_FOR_OVERDUE: ReadonlySet<WorkflowStatus> = new Set(["IN_PROGRESS", "SUBMITTED", "UNDER_REVIEW", "REVISION_REQUIRED", "RESUBMITTED", "SCHEDULED", "DRAFT"]);
export const MIN_REASON = 10;
const DEFAULT_DURATION = 30;

/** Bugungi sana Toshkent vaqti bo'yicha (YYYY-MM-DD) */
export function todayIso(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function sortedStages(defs: WorkflowStageDef[]) {
  return [...defs].sort((a, b) => a.order - b.order);
}

/** Saqlangan holat + deadline asosida ko'rsatiladigan holat */
export function effectiveStatus(state: Pick<ApplicantStageState, "status" | "deadline">, today: string): WorkflowStatus {
  if (state.deadline && state.deadline < today && ACTIVE_FOR_OVERDUE.has(state.status)) return "OVERDUE";
  return state.status;
}

export function initialStageStates(defs: WorkflowStageDef[], today: string): ApplicantStageState[] {
  return sortedStages(defs).map((d, i) => ({
    stage_code: d.code,
    status: i === 0 ? "IN_PROGRESS" : "NOT_STARTED",
    responsible_id: null,
    started_at: i === 0 ? today : null,
    deadline: i === 0 ? addDays(today, d.default_duration_days ?? DEFAULT_DURATION) : null,
    completed_at: null,
    comment: null,
  }));
}

export function requirementsOf(stageCode: string, reqs: StageRequirement[]) {
  return reqs.filter((r) => r.stage_code === stageCode);
}

export function checkOf(detail: Pick<ApplicantDetail, "checks">, code: string): RequirementCheck | undefined {
  return detail.checks.find((c) => c.requirement_code === code);
}

/** Joriy bosqichning bajarilmagan majburiy bandlari */
export function missingRequirements(detail: Pick<ApplicantDetail, "checks">, stageCode: string, reqs: StageRequirement[]) {
  return requirementsOf(stageCode, reqs).filter((r) => r.mandatory && checkOf(detail, r.code)?.status !== "approved");
}

type Draft = Omit<StageTransition, "id" | "created_by" | "created_by_name" | "created_at">;

export interface TransitionPlan {
  stages: ApplicantStageState[];
  current_stage_code: string;
  transition: Draft;
  /** Oxirgi bosqich yakunlandi */
  completed: boolean;
}

function stateOf(detail: ApplicantDetail, code: string): ApplicantStageState {
  const s = detail.stages.find((x) => x.stage_code === code);
  if (!s) throw new WorkflowError(`Bosqich holati topilmadi: ${code}`);
  return s;
}

function currentDef(detail: ApplicantDetail, defs: WorkflowStageDef[]) {
  const def = defs.find((d) => d.code === detail.current_stage_code);
  if (!def) throw new WorkflowError("Joriy bosqich workflow shablonida topilmadi");
  return def;
}

function cleanReason(reason: string | null | undefined) {
  const r = (reason ?? "").trim();
  return r.length ? r : null;
}

export function planAdvance(
  detail: ApplicantDetail,
  defs: WorkflowStageDef[],
  reqs: StageRequirement[],
  opts: { exception?: boolean; reason?: string | null; today: string },
): TransitionPlan {
  const ordered = sortedStages(defs);
  const cur = currentDef(detail, ordered);
  const curState = stateOf(detail, cur.code);
  if (DONE_STATUSES.has(curState.status)) throw new WorkflowError("Jarayon allaqachon yakunlangan");
  const reason = cleanReason(opts.reason);
  const exception = !!opts.exception;
  if (exception && (reason?.length ?? 0) < MIN_REASON)
    throw new WorkflowError(`Istisno uchun sabab kamida ${MIN_REASON} belgidan iborat bo‘lishi kerak`, "REASON_REQUIRED");

  const missing = missingRequirements(detail, cur.code, reqs);
  if (!exception && missing.length)
    throw new WorkflowError(`Majburiy bandlar bajarilmagan: ${missing.map((m) => m.name).join(", ")}`, "REQUIREMENTS_MISSING");
  if (!exception && curState.status === "REJECTED")
    throw new WorkflowError("Bosqich rad etilgan — keyingi bosqichga faqat istisno tartibida o‘tish mumkin", "REQUIREMENTS_MISSING");

  const fromStatus = effectiveStatus(curState, opts.today);
  const next = ordered.find((d) => d.order > cur.order);
  const stages = detail.stages.map((s) => {
    if (s.stage_code === cur.code) return { ...s, status: "COMPLETED" as const, completed_at: opts.today };
    if (next && s.stage_code === next.code)
      return { ...s, status: "IN_PROGRESS" as const, started_at: opts.today, completed_at: null, deadline: addDays(opts.today, next.default_duration_days ?? DEFAULT_DURATION) };
    return s;
  });
  return {
    stages,
    current_stage_code: next?.code ?? cur.code,
    completed: !next,
    transition: {
      from_stage_code: cur.code,
      to_stage_code: next?.code ?? cur.code,
      from_status: fromStatus,
      to_status: next ? "IN_PROGRESS" : "COMPLETED",
      is_exception: exception,
      reason,
    },
  };
}

export function planReturn(
  detail: ApplicantDetail,
  defs: WorkflowStageDef[],
  opts: { toStageCode: string; reason: string; today: string },
): TransitionPlan {
  const ordered = sortedStages(defs);
  const cur = currentDef(detail, ordered);
  const target = ordered.find((d) => d.code === opts.toStageCode);
  if (!target || target.order >= cur.order) throw new WorkflowError("Faqat oldingi bosqichlardan biriga qaytarish mumkin");
  const reason = cleanReason(opts.reason);
  if ((reason?.length ?? 0) < MIN_REASON)
    throw new WorkflowError(`Qaytarish sababi kamida ${MIN_REASON} belgidan iborat bo‘lishi kerak`, "REASON_REQUIRED");
  const order = new Map(ordered.map((d) => [d.code, d.order]));
  const stages = detail.stages.map((s) => {
    const o = order.get(s.stage_code) ?? 0;
    if (s.stage_code === target.code)
      return { ...s, status: "REVISION_REQUIRED" as const, started_at: opts.today, completed_at: null, deadline: addDays(opts.today, target.default_duration_days ?? DEFAULT_DURATION) };
    if (o > target.order && o <= cur.order) return { ...s, status: "NOT_STARTED" as const, started_at: null, deadline: null, completed_at: null };
    return s;
  });
  return {
    stages,
    current_stage_code: target.code,
    completed: false,
    transition: {
      from_stage_code: cur.code,
      to_stage_code: target.code,
      from_status: effectiveStatus(stateOf(detail, cur.code), opts.today),
      to_status: "REVISION_REQUIRED",
      is_exception: false,
      reason,
    },
  };
}

/** Joriy bosqich holati/deadline/mas'ul/izohini o'zgartirish. Holat o'zgarsa — o'tish yozuvi qaytadi. */
export function planStageUpdate(
  detail: ApplicantDetail,
  patch: { status: WorkflowStatus; deadline: string | null; responsible_id: string | null; comment: string | null },
  today: string,
): { stages: ApplicantStageState[]; transition: Draft | null } {
  if (!(MANUAL_STATUSES as readonly string[]).includes(patch.status))
    throw new WorkflowError("Bu holatni qo‘lda o‘rnatib bo‘lmaydi (yakunlash — “Keyingi bosqich” orqali)");
  const cur = stateOf(detail, detail.current_stage_code);
  if (DONE_STATUSES.has(cur.status)) throw new WorkflowError("Yakunlangan bosqichni o‘zgartirib bo‘lmaydi");
  const stages = detail.stages.map((s) =>
    s.stage_code === cur.stage_code
      ? { ...s, status: patch.status, deadline: patch.deadline, responsible_id: patch.responsible_id, comment: cleanReason(patch.comment) }
      : s,
  );
  const transition: Draft | null =
    patch.status !== cur.status
      ? { from_stage_code: cur.stage_code, to_stage_code: cur.stage_code, from_status: effectiveStatus(cur, today), to_status: patch.status, is_exception: false, reason: null }
      : null;
  return { stages, transition };
}

/**
 * Band holatini belgilash. Joriy bosqichda band qaytarilsa (returned) — bosqich REVISION_REQUIRED bo'ladi.
 * Kelajakdagi bosqich bandlarini belgilab bo'lmaydi.
 */
export function planRequirementCheck(
  detail: ApplicantDetail,
  defs: WorkflowStageDef[],
  reqs: StageRequirement[],
  input: { code: string; status: RequirementCheck["status"]; comment: string | null; actorId: string; nowIso: string; today: string },
): { checks: RequirementCheck[]; stages: ApplicantStageState[]; transition: Draft | null; oak_approved: boolean } {
  const req = reqs.find((r) => r.code === input.code);
  if (!req) throw new WorkflowError("Band topilmadi");
  const ordered = sortedStages(defs);
  const cur = currentDef(detail, ordered);
  const reqOrder = ordered.find((d) => d.code === req.stage_code)?.order ?? Infinity;
  if (reqOrder > cur.order) throw new WorkflowError("Keyingi bosqich bandini hali belgilab bo‘lmaydi");
  const comment = cleanReason(input.comment);
  if (input.status === "returned" && (comment?.length ?? 0) < 3) throw new WorkflowError("Qaytarish uchun izoh yozing");

  const entry: RequirementCheck = {
    requirement_code: req.code,
    status: input.status,
    comment,
    checked_by: input.status === "pending" ? null : input.actorId,
    checked_at: input.status === "pending" ? null : input.nowIso,
  };
  const checks = [...detail.checks.filter((c) => c.requirement_code !== req.code), entry];

  let stages = detail.stages;
  let transition: Draft | null = null;
  const curState = stateOf(detail, cur.code);
  if (input.status === "returned" && req.stage_code === cur.code && curState.status !== "REVISION_REQUIRED" && !DONE_STATUSES.has(curState.status)) {
    stages = detail.stages.map((s) => (s.stage_code === cur.code ? { ...s, status: "REVISION_REQUIRED" as const } : s));
    transition = { from_stage_code: cur.code, to_stage_code: cur.code, from_status: effectiveStatus(curState, input.today), to_status: "REVISION_REQUIRED", is_exception: false, reason: `${req.name}: ${comment}` };
  }
  const oak_approved = checks.some((c) => c.requirement_code === "OAK_DECISION" && c.status === "approved");
  return { checks, stages, transition, oak_approved };
}

/** Diqqat talab qiladigan talabgorlar: muddati o'tgan, 7 kun ichida tugaydigan, qayta ishlash talab etilgan */
export function attentionReason(
  a: { current_stage_status: WorkflowStatus; current_stage_deadline?: string | null },
  today: string,
): "overdue" | "due_soon" | "revision" | null {
  if (a.current_stage_status === "OVERDUE") return "overdue";
  if (a.current_stage_status === "REVISION_REQUIRED") return "revision";
  if (a.current_stage_deadline && !DONE_STATUSES.has(a.current_stage_status) && a.current_stage_deadline <= addDays(today, 7)) return "due_soon";
  return null;
}
