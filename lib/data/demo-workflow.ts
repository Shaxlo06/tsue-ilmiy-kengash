// Demo bazasi uchun: oddiy talabgor yozuvidan to'liq workflow holatini (bosqichlar, bandlar, tarix) tiklash.
// Faqat DemoStore seed/upgrade'da ishlatiladi. Production ma'lumotlari SQL funksiyalari orqali yaratiladi.
import { randomUUID } from "node:crypto";
import type { Applicant, ApplicantDetail, RequirementCheck, StageRequirement, StageTransition, WorkflowStageDef } from "@/types/domain";
import { addDays, DONE_STATUSES, requirementsOf, sortedStages } from "@/features/workflow/engine";

const DEADLINE_OFFSETS = [-6, 3, 12, 25, 40, 5, 18, -2, 30];

export function hydrateDemoApplicant(
  a: Applicant,
  defs: WorkflowStageDef[],
  reqs: StageRequirement[],
  today: string,
  index: number,
  system: { id: string; name: string },
): ApplicantDetail {
  const ordered = sortedStages(defs);
  const cur = ordered.find((d) => d.code === a.current_stage_code) ?? ordered[0];
  const stored = a.current_stage_status === "OVERDUE" ? "IN_PROGRESS" : a.current_stage_status;
  const done = DONE_STATUSES.has(stored);
  const offset = a.current_stage_status === "OVERDUE" ? -6 : DEADLINE_OFFSETS[index % DEADLINE_OFFSETS.length];
  const startOf = (order: number) => addDays(today, -(cur.order - order + 1) * 18);

  const stages = ordered.map((d) => {
    if (d.order < cur.order)
      return { stage_code: d.code, status: "COMPLETED" as const, responsible_id: null, started_at: startOf(d.order), deadline: addDays(startOf(d.order), d.default_duration_days ?? 30), completed_at: addDays(startOf(d.order), 16), comment: null };
    if (d.order === cur.order)
      return { stage_code: d.code, status: stored, responsible_id: null, started_at: startOf(d.order), deadline: done ? null : addDays(today, offset), completed_at: done ? addDays(today, -1) : null, comment: null };
    return { stage_code: d.code, status: "NOT_STARTED" as const, responsible_id: null, started_at: null, deadline: null, completed_at: null, comment: null };
  });

  const checks: RequirementCheck[] = [];
  const approve = (r: StageRequirement, at: string | null) =>
    checks.push({ requirement_code: r.code, status: "approved", comment: null, checked_by: system.id, checked_at: at ? `${at}T09:00:00.000Z` : null });
  for (const d of ordered.filter((x) => x.order < cur.order)) for (const r of requirementsOf(d.code, reqs)) approve(r, stages[d.order - 1]?.completed_at ?? null);
  const curReqs = requirementsOf(cur.code, reqs);
  if (done) curReqs.forEach((r) => approve(r, addDays(today, -1)));
  else {
    curReqs.slice(0, Math.floor(curReqs.length / 2)).forEach((r) => approve(r, addDays(today, -3)));
    if (stored === "REVISION_REQUIRED" && curReqs.length) {
      const r = curReqs[curReqs.length - 1];
      checks.push({ requirement_code: r.code, status: "returned", comment: "Kamchiliklar aniqlandi: rasmiylashtirishni tuzating (demo)", checked_by: system.id, checked_at: `${addDays(today, -2)}T10:00:00.000Z` });
    }
  }

  const transitions: StageTransition[] = [];
  const tr = (from: string | null, to: string, fs: StageTransition["from_status"], ts: StageTransition["to_status"], at: string) =>
    transitions.unshift({ id: randomUUID(), from_stage_code: from, to_stage_code: to, from_status: fs, to_status: ts, is_exception: false, reason: null, created_by: system.id, created_by_name: system.name, created_at: `${at}T09:00:00.000Z` });
  tr(null, ordered[0].code, null, "IN_PROGRESS", startOf(1));
  for (const d of ordered.filter((x) => x.order < cur.order)) {
    const next = ordered.find((x) => x.order === d.order + 1)!;
    tr(d.code, next.code, "IN_PROGRESS", "IN_PROGRESS", stages[d.order - 1].completed_at!);
  }

  return {
    ...a,
    current_stage_status: stored,
    oak_approved: a.oak_approved || checks.some((c) => c.requirement_code === "OAK_DECISION" && c.status === "approved"),
    birth_date: null,
    performing_organization: "Toshkent davlat iqtisodiyot universiteti",
    template_version: 1,
    stages,
    checks,
    transitions,
    archived: false,
  };
}
