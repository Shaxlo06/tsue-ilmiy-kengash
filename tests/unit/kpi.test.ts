import { describe, expect, it } from "vitest";
import { computeKpis } from "@/features/analytics/kpi";
import { applicantBuckets, progressPercent } from "@/features/applicants/phase";
import { INITIAL_WORKFLOW_STAGES as stages } from "@/features/councils/initial-config";
import type { Applicant, Council, WorkflowStatus } from "@/types/domain";

const app = (code: string, status: WorkflowStatus, extra: Partial<Applicant> = {}): Applicant => ({
  id: Math.random().toString(), profile_id: null, full_name: "X", degree_type: "PHD", council_id: "c1", specialty_id: "s1",
  dissertation_title: "T", supervisor_name: null, current_stage_code: code, current_stage_status: status, defense_date: null,
  oak_approved: false, is_demo: true, created_at: "", updated_at: "", ...extra,
});

describe("Talabgor toifalari", () => {
  it("ekspertiza va seminar", () => {
    expect(applicantBuckets(app("PRELIMINARY_EXPERTISE", "UNDER_REVIEW"), stages).has("expertise")).toBe(true);
    expect(applicantBuckets(app("SCIENTIFIC_SEMINAR", "SCHEDULED"), stages).has("seminar")).toBe(true);
  });
  it("himoyaga tayyor", () => {
    expect(applicantBuckets(app("DEFENSE_PREPARATION", "COMPLETED"), stages).has("ready")).toBe(true);
    expect(applicantBuckets(app("DEFENSE_PREPARATION", "IN_PROGRESS"), stages).has("ready")).toBe(false);
    expect(applicantBuckets(app("DEFENSE", "SCHEDULED"), stages).has("ready")).toBe(true);
  });
  it("himoya qilgan / OAK", () => {
    expect(applicantBuckets(app("VOTING_DECISION", "IN_PROGRESS"), stages).has("defended")).toBe(false);
    expect(applicantBuckets(app("VOTING_DECISION", "COMPLETED"), stages).has("defended")).toBe(true);
    const oak = applicantBuckets(app("OAK_SUBMISSION", "SUBMITTED"), stages);
    expect(oak.has("defended") && oak.has("awaiting_oak")).toBe(true);
    const done = applicantBuckets(app("DIGITAL_ARCHIVE", "COMPLETED", { oak_approved: true }), stages);
    expect(done.has("approved") && !done.has("awaiting_oak")).toBe(true);
  });
  it("progress faqat majburiy bajarilgan bosqichlardan", () => {
    expect(progressPercent(app("REGISTRATION", "IN_PROGRESS"), stages)).toBe(0);
    expect(progressPercent(app("DIGITAL_ARCHIVE", "COMPLETED"), stages)).toBe(100);
    expect(progressPercent(app("PRELIMINARY_DISCUSSION", "IN_PROGRESS"), stages)).toBe(Math.round((3 / 19) * 100));
  });
});

describe("Dashboard KPI", () => {
  it("arxivlangan kengash va uning talabgorlari hisobga olinmaydi", () => {
    const council = (id: string, status: "active" | "archived") => ({ id, status, specialties: [{ specialty_id: "s1", kind: "permanent", degree_phd: true, degree_dsc: true }] }) as unknown as Council;
    const k = computeKpis({
      councils: [council("c1", "active"), council("c2", "archived")],
      specialties: [{ id: "s1", code: "08.00.07", name: "M", status: "active", created_at: "", updated_at: "" }],
      assignments: [
        { id: "1", user_id: "u1", role: "COUNCIL_MEMBER", council_id: "c1", is_active: true, created_at: "" },
        { id: "2", user_id: "u1", role: "COUNCIL_CHAIR", council_id: "c1", is_active: true, created_at: "" },
        { id: "3", user_id: "u2", role: "COUNCIL_MEMBER", council_id: "c2", is_active: true, created_at: "" },
      ],
      applicants: [app("SCIENTIFIC_SEMINAR", "IN_PROGRESS"), app("DEFENSE", "SCHEDULED", { degree_type: "DSC" }), app("SCIENTIFIC_SEMINAR", "IN_PROGRESS", { council_id: "c2" })],
      stages,
    });
    expect(k).toMatchObject({ councils: 1, specialties: 1, councilMembers: 1, phd: 1, dsc: 1, seminar: 1, ready: 1 });
  });
});
