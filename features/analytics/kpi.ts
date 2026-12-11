import type { Applicant, Council, RoleAssignment, Specialty, WorkflowStageDef } from "@/types/domain";
import { applicantBuckets, type ApplicantBucket } from "@/features/applicants/phase";

export interface DashboardKpis {
  councils: number;
  specialties: number;
  councilMembers: number;
  phd: number;
  dsc: number;
  expertise: number;
  seminar: number;
  ready: number;
  defended: number;
  awaitingOak: number;
  approved: number;
}

/** KPI'lar real ma'lumotlardan hisoblanadi (hech qanday soxta raqam yo'q). */
export function computeKpis(input: {
  councils: Council[];
  specialties: Specialty[];
  assignments: RoleAssignment[];
  applicants: Applicant[];
  stages: WorkflowStageDef[];
}): DashboardKpis {
  const activeCouncils = input.councils.filter((c) => c.status === "active");
  const councilIds = new Set(activeCouncils.map((c) => c.id));
  const specialtyIds = new Set(
    activeCouncils.flatMap((c) => c.specialties.map((s) => s.specialty_id)),
  );
  const activeSpecialties = input.specialties.filter((s) => s.status === "active" && specialtyIds.has(s.id));
  const members = new Set(
    input.assignments
      .filter((a) => a.is_active && a.council_id && councilIds.has(a.council_id))
      .filter((a) => ["COUNCIL_MEMBER", "COUNCIL_CHAIR", "DEPUTY_CHAIR", "SCIENTIFIC_SECRETARY"].includes(a.role))
      .map((a) => a.user_id),
  );
  const apps = input.applicants.filter((a) => councilIds.has(a.council_id));
  const count = (b: ApplicantBucket) => apps.filter((a) => applicantBuckets(a, input.stages).has(b)).length;
  return {
    councils: activeCouncils.length,
    specialties: activeSpecialties.length,
    councilMembers: members.size,
    phd: apps.filter((a) => a.degree_type === "PHD").length,
    dsc: apps.filter((a) => a.degree_type === "DSC").length,
    expertise: count("expertise"),
    seminar: count("seminar"),
    ready: count("ready"),
    defended: count("defended"),
    awaitingOak: count("awaiting_oak"),
    approved: count("approved"),
  };
}

/** Bosqichlar bo'yicha taqsimot (grafik uchun) */
export function stageDistribution(applicants: Applicant[], stages: WorkflowStageDef[]) {
  return stages.map((s) => ({
    code: s.code,
    order: s.order,
    name: s.name,
    count: applicants.filter((a) => a.current_stage_code === s.code).length,
  }));
}
