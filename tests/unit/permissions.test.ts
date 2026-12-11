import { describe, expect, it } from "vitest";
import { accessibleCouncilIds, can, PERMISSIONS, ROLE_PERMISSIONS, validateAssignmentScope } from "@/lib/auth/permissions";
import { ROLES } from "@/types/domain";

const a = (role: (typeof ROLES)[number], council_id: string | null = null, is_active = true) => ({ role, council_id, is_active });

describe("RBAC can()", () => {
  it("SUPER_ADMIN barcha ruxsatlarga ega", () => {
    for (const p of PERMISSIONS) expect(can(a("SUPER_ADMIN"), p, "any")).toBe(true);
  });
  it("kengash roli faqat o‘z kengashida ishlaydi", () => {
    expect(can(a("SCIENTIFIC_SECRETARY", "c1"), "applicants.manage", "c1")).toBe(true);
    expect(can(a("SCIENTIFIC_SECRETARY", "c1"), "applicants.manage", "c2")).toBe(false);
    expect(can(a("SCIENTIFIC_SECRETARY", "c1"), "applicants.manage", null)).toBe(false);
  });
  it("nofaol tayinlov hech narsa bermaydi", () => {
    expect(can(a("SUPER_ADMIN", null, false), "dashboard.view")).toBe(false);
    expect(can(null, "dashboard.view")).toBe(false);
  });
  it("rektor faqat ko‘radi, boshqarmaydi", () => {
    expect(can(a("UNIVERSITY_ADMIN"), "applicants.view", "c1")).toBe(true);
    expect(can(a("UNIVERSITY_ADMIN"), "councils.manage")).toBe(false);
    expect(can(a("UNIVERSITY_ADMIN"), "users.view")).toBe(false);
  });
  it("talabgor, taqrizchi va seminar a’zosi monitoringga kira olmaydi", () => {
    for (const r of ["APPLICANT", "REVIEWER", "SEMINAR_MEMBER", "SUPERVISOR"] as const) {
      expect(can(a(r, "c1"), "applicants.view", "c1")).toBe(false);
      expect(can(a(r, "c1"), "users.view")).toBe(false);
    }
  });
  it("har bir rol uchun matritsa mavjud", () => {
    for (const r of ROLES) expect(ROLE_PERMISSIONS[r]).toContain("dashboard.view");
  });
  it("accessibleCouncilIds", () => {
    expect(accessibleCouncilIds(a("SUPER_ADMIN"))).toBeNull();
    expect(accessibleCouncilIds(a("COUNCIL_CHAIR", "c3"))).toEqual(["c3"]);
    expect(accessibleCouncilIds(a("COUNCIL_CHAIR", "c3", false))).toEqual([]);
  });
  it("rol doirasi validatsiyasi", () => {
    expect(validateAssignmentScope("SUPER_ADMIN", "c1")).not.toBeNull();
    expect(validateAssignmentScope("COUNCIL_MEMBER", null)).not.toBeNull();
    expect(validateAssignmentScope("COUNCIL_MEMBER", "c1")).toBeNull();
  });
});
