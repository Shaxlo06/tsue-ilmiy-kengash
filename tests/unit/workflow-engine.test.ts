import { describe, expect, it } from "vitest";
import type { ApplicantDetail } from "@/types/domain";
import { INITIAL_STAGE_REQUIREMENTS as REQS, INITIAL_WORKFLOW_STAGES as DEFS } from "@/features/councils/initial-config";
import {
  addDays, attentionReason, effectiveStatus, initialStageStates, missingRequirements, planAdvance,
  planRequirementCheck, planReturn, planStageUpdate, todayIso, WorkflowError,
} from "@/features/workflow/engine";

const TODAY = "2026-12-11";

function fresh(): ApplicantDetail {
  return {
    id: "a1", profile_id: null, full_name: "Sinov", degree_type: "PHD", council_id: "c1", specialty_id: "s1",
    dissertation_title: "Mavzu", supervisor_name: null, current_stage_code: "REGISTRATION", current_stage_status: "IN_PROGRESS",
    defense_date: null, oak_approved: false, is_demo: true, created_at: "", updated_at: "",
    birth_date: null, performing_organization: null, template_version: 1,
    stages: initialStageStates(DEFS, TODAY), checks: [], transitions: [], archived: false,
  };
}

function approve(a: ApplicantDetail, stage: string): ApplicantDetail {
  let checks = a.checks;
  for (const r of REQS.filter((x) => x.stage_code === stage))
    checks = planRequirementCheck({ ...a, checks }, DEFS, REQS, { code: r.code, status: "approved", comment: null, actorId: "u", nowIso: "", today: TODAY }).checks;
  return { ...a, checks };
}

function apply(a: ApplicantDetail, p: ReturnType<typeof planAdvance>): ApplicantDetail {
  return { ...a, stages: p.stages, current_stage_code: p.current_stage_code };
}

describe("sana yordamchilari", () => {
  it("addDays oy/yil chegarasidan o‘tadi", () => {
    expect(addDays("2026-12-25", 10)).toBe("2027-01-04");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
  it("todayIso Toshkent vaqtida", () => {
    expect(todayIso(new Date("2026-12-10T20:30:00Z"))).toBe("2026-12-11"); // UTC+5
  });
});

describe("boshlang‘ich holat", () => {
  it("1-bosqich IN_PROGRESS + standart deadline, qolganlari NOT_STARTED", () => {
    const s = initialStageStates(DEFS, TODAY);
    expect(s).toHaveLength(19);
    expect(s[0]).toMatchObject({ status: "IN_PROGRESS", deadline: addDays(TODAY, 7) });
    expect(s.slice(1).every((x) => x.status === "NOT_STARTED" && !x.deadline)).toBe(true);
  });
});

describe("planAdvance", () => {
  it("majburiy bandlar bajarilmasa — rad etiladi va ro‘yxat qaytadi", () => {
    expect(() => planAdvance(fresh(), DEFS, REQS, { today: TODAY })).toThrow(/Majburiy bandlar bajarilmagan/);
    expect(missingRequirements(fresh(), "REGISTRATION", REQS).map((r) => r.code)).toEqual(["PERSONAL_DATA", "SUPERVISOR_ASSIGNED"]);
  });

  it("bandlar tasdiqlangach keyingi bosqichga o‘tadi, deadline hisoblanadi", () => {
    const p = planAdvance(approve(fresh(), "REGISTRATION"), DEFS, REQS, { today: TODAY });
    expect(p.current_stage_code).toBe("DOCUMENT_SUBMISSION");
    expect(p.stages[0]).toMatchObject({ status: "COMPLETED", completed_at: TODAY });
    expect(p.stages[1]).toMatchObject({ status: "IN_PROGRESS", started_at: TODAY, deadline: addDays(TODAY, 14) });
    expect(p.transition).toMatchObject({ from_stage_code: "REGISTRATION", to_stage_code: "DOCUMENT_SUBMISSION", is_exception: false });
  });

  it("istisno: sababsiz yoki qisqa sabab bilan rad etiladi", () => {
    expect(() => planAdvance(fresh(), DEFS, REQS, { exception: true, reason: "qisqa", today: TODAY })).toThrow(WorkflowError);
    const p = planAdvance(fresh(), DEFS, REQS, { exception: true, reason: "Rektor buyrug‘i asosida", today: TODAY });
    expect(p.transition).toMatchObject({ is_exception: true, reason: "Rektor buyrug‘i asosida" });
  });

  it("rad etilgan bosqichdan faqat istisno bilan", () => {
    const a = approve(fresh(), "REGISTRATION");
    a.stages[0] = { ...a.stages[0], status: "REJECTED" };
    expect(() => planAdvance(a, DEFS, REQS, { today: TODAY })).toThrow(/istisno/);
  });

  it("oxirgi bosqich yakunlansa — jarayon tugaydi, keyin o‘tish yo‘q", () => {
    let a = fresh();
    for (const d of DEFS) {
      a = approve(a, d.code);
      const p = planAdvance(a, DEFS, REQS, { today: TODAY });
      a = apply(a, p);
      if (d.code === "DIGITAL_ARCHIVE") expect(p.completed).toBe(true);
    }
    expect(a.current_stage_code).toBe("DIGITAL_ARCHIVE");
    expect(() => planAdvance(a, DEFS, REQS, { today: TODAY })).toThrow(/yakunlangan/);
  });
});

describe("planReturn", () => {
  it("sabab majburiy; faqat oldingi bosqichga; oraliq bosqichlar tozalanadi", () => {
    let a = fresh();
    for (const code of ["REGISTRATION", "DOCUMENT_SUBMISSION"]) a = apply(approve(a, code), planAdvance(approve(a, code), DEFS, REQS, { today: TODAY }));
    expect(a.current_stage_code).toBe("PRELIMINARY_EXPERTISE");
    expect(() => planReturn(a, DEFS, { toStageCode: "REGISTRATION", reason: "", today: TODAY })).toThrow(/sababi/);
    expect(() => planReturn(a, DEFS, { toStageCode: "DEFENSE", reason: "Noto‘g‘ri yo‘nalish", today: TODAY })).toThrow(/oldingi/);
    const p = planReturn(a, DEFS, { toStageCode: "REGISTRATION", reason: "Shaxsiy ma’lumotlar xato", today: TODAY });
    expect(p.current_stage_code).toBe("REGISTRATION");
    expect(p.stages[0].status).toBe("REVISION_REQUIRED");
    expect(p.stages[1]).toMatchObject({ status: "NOT_STARTED", completed_at: null });
    expect(p.stages[2]).toMatchObject({ status: "NOT_STARTED", deadline: null });
  });
});

describe("planStageUpdate va bandlar", () => {
  it("COMPLETED/OVERDUE ni qo‘lda o‘rnatib bo‘lmaydi; holat o‘zgarsa tarix yoziladi", () => {
    expect(() => planStageUpdate(fresh(), { status: "COMPLETED", deadline: null, responsible_id: null, comment: null }, TODAY)).toThrow();
    expect(() => planStageUpdate(fresh(), { status: "OVERDUE", deadline: null, responsible_id: null, comment: null }, TODAY)).toThrow();
    const r = planStageUpdate(fresh(), { status: "UNDER_REVIEW", deadline: "2027-01-01", responsible_id: "u1", comment: "  " }, TODAY);
    expect(r.stages[0]).toMatchObject({ status: "UNDER_REVIEW", deadline: "2027-01-01", responsible_id: "u1", comment: null });
    expect(r.transition).toMatchObject({ from_status: "IN_PROGRESS", to_status: "UNDER_REVIEW" });
    expect(planStageUpdate(fresh(), { status: "IN_PROGRESS", deadline: null, responsible_id: null, comment: "izoh" }, TODAY).transition).toBeNull();
  });

  it("band qaytarilsa izoh majburiy va joriy bosqich REVISION_REQUIRED bo‘ladi", () => {
    const base = { code: "PERSONAL_DATA", actorId: "u", nowIso: "t", today: TODAY } as const;
    expect(() => planRequirementCheck(fresh(), DEFS, REQS, { ...base, status: "returned", comment: "" })).toThrow(/izoh/);
    const r = planRequirementCheck(fresh(), DEFS, REQS, { ...base, status: "returned", comment: "Pasport nusxasi yo‘q" });
    expect(r.stages[0].status).toBe("REVISION_REQUIRED");
    expect(r.transition?.reason).toContain("Pasport nusxasi yo‘q");
  });

  it("kelajakdagi bosqich bandini belgilab bo‘lmaydi; OAK qarori tasdiqlansa oak_approved", () => {
    expect(() => planRequirementCheck(fresh(), DEFS, REQS, { code: "OAK_DECISION", status: "approved", comment: null, actorId: "u", nowIso: "t", today: TODAY })).toThrow(/Keyingi bosqich/);
    const a = { ...fresh(), current_stage_code: "OAK_EXPERTISE" };
    expect(planRequirementCheck(a, DEFS, REQS, { code: "OAK_DECISION", status: "approved", comment: null, actorId: "u", nowIso: "t", today: TODAY }).oak_approved).toBe(true);
  });
});

describe("muddat va diqqat", () => {
  it("deadline o‘tgan faol bosqich OVERDUE; yakunlangan yoki boshlanmagan emas", () => {
    expect(effectiveStatus({ status: "IN_PROGRESS", deadline: "2026-12-10" }, TODAY)).toBe("OVERDUE");
    expect(effectiveStatus({ status: "IN_PROGRESS", deadline: TODAY }, TODAY)).toBe("IN_PROGRESS");
    expect(effectiveStatus({ status: "COMPLETED", deadline: "2026-01-01" }, TODAY)).toBe("COMPLETED");
    expect(effectiveStatus({ status: "NOT_STARTED", deadline: "2026-01-01" }, TODAY)).toBe("NOT_STARTED");
  });
  it("attentionReason", () => {
    expect(attentionReason({ current_stage_status: "OVERDUE" }, TODAY)).toBe("overdue");
    expect(attentionReason({ current_stage_status: "REVISION_REQUIRED" }, TODAY)).toBe("revision");
    expect(attentionReason({ current_stage_status: "IN_PROGRESS", current_stage_deadline: addDays(TODAY, 5) }, TODAY)).toBe("due_soon");
    expect(attentionReason({ current_stage_status: "IN_PROGRESS", current_stage_deadline: addDays(TODAY, 30) }, TODAY)).toBeNull();
  });
});
