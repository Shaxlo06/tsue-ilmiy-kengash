// Workflow Engine — SQL darajasidagi qoidalar (0011_workflow_engine.sql). Haqiqiy migratsiyalar PGlite'da.
import { beforeAll, describe, expect, it } from "vitest";
import { asUser, councilIds, createDb, createUser, type Db } from "./harness";

let db: Db;
let c1: string, c2: string;
let secretary1: string, secretary2: string, applicantUser: string, otherApplicantUser: string, member1: string;
let specialty: string, foreignSpecialty: string;
let app: string;

type Q = Parameters<Parameters<typeof asUser>[2]>[0];
const register = (tx: Q, council: string, spec: string, profile: string | null, name = "Sinov Talabgor Birinchi") =>
  tx.query<{ id: string }>(
    "select public.wf_register_applicant($1,$2,null,'PHD',$3,'Raqamli iqtisodiyotda sinov mavzusi',$4,'TSUE',$5) as id",
    [council, name, spec, "Rahbar Sinov", profile],
  ).then((r) => r.rows[0].id);

async function overview(id: string) {
  return (await db.query<{ current_stage_code: string; current_stage_status: string; current_stage_deadline: string | null }>(
    "select current_stage_code, current_stage_status, current_stage_deadline::text from public.v_applicant_overview where id = $1", [id])).rows[0];
}

async function approveAll(stageCode: string) {
  const codes = (await db.query<{ code: string }>("select code from public.v_default_stage_requirements where stage_code = $1", [stageCode])).rows;
  await asUser(db, secretary1, async (tx) => {
    for (const c of codes) await tx.query("select public.wf_set_check($1,$2,'approved',null)", [app, c.code]);
  });
}

beforeAll(async () => {
  db = await createDb();
  [c1, c2] = await councilIds(db);
  // 23.01 kengashi: 08.00.07, 08.00.08; 08.00.01 — boshqa kengashniki
  specialty = (await db.query<{ id: string }>("select id from public.specialties where code = '08.00.07'")).rows[0].id;
  foreignSpecialty = (await db.query<{ id: string }>("select id from public.specialties where code = '08.00.01'")).rows[0].id;
  secretary1 = await createUser(db, "kotib.2301", [{ role: "SCIENTIFIC_SECRETARY", council_id: c1 }]);
  secretary2 = await createUser(db, "kotib.2302", [{ role: "SCIENTIFIC_SECRETARY", council_id: c2 }]);
  member1 = await createUser(db, "azo.2301.001", [{ role: "COUNCIL_MEMBER", council_id: c1 }]);
  applicantUser = await createUser(db, "phd.2026.0001", [{ role: "APPLICANT", council_id: c1 }]);
  otherApplicantUser = await createUser(db, "phd.2026.0002", [{ role: "APPLICANT", council_id: c1 }]);
  app = await asUser(db, secretary1, (tx) => register(tx, c1, specialty, applicantUser));
  await asUser(db, secretary1, (tx) => register(tx, c1, specialty, otherApplicantUser, "Sinov Talabgor Ikkinchi"));
});

describe("Seed: bosqich bandlari", () => {
  it("19 bosqichning har biri uchun majburiy bandlar va standart muddat bor", async () => {
    const r = await db.query<{ n: number; stages: number }>("select count(*)::int n, count(distinct stage_code)::int stages from public.v_default_stage_requirements");
    expect(r.rows[0]).toEqual({ n: 42, stages: 19 });
    const d = await db.query<{ n: number }>("select count(*)::int n from public.v_default_workflow_stages where default_duration_days is null");
    expect(d.rows[0].n).toBe(0);
  });
});

describe("Ro‘yxatga olish", () => {
  it("talabgor 1-bosqichda IN_PROGRESS holatida, deadline bilan yaratiladi", async () => {
    const o = await overview(app);
    expect(o.current_stage_code).toBe("REGISTRATION");
    expect(o.current_stage_status).toBe("IN_PROGRESS");
    expect(o.current_stage_deadline).not.toBeNull();
    const st = await db.query<{ n: number }>("select count(*)::int n from public.v_applicant_stage_states where applicant_id = $1", [app]);
    expect(st.rows[0].n).toBe(19);
  });

  it("boshqa kengash kotibi ro‘yxatga ola olmaydi", async () => {
    await expect(asUser(db, secretary2, (tx) => register(tx, c1, specialty, null))).rejects.toThrow(/FORBIDDEN|row-level security/);
  });

  it("kengashga biriktirilmagan ixtisoslik rad etiladi", async () => {
    await expect(asUser(db, secretary1, (tx) => register(tx, c1, foreignSpecialty, null))).rejects.toThrow(/WF_SPECIALTY_NOT_IN_COUNCIL/);
  });

  it("kengash a’zosi (applicants.manage yo‘q) ro‘yxatga ola olmaydi", async () => {
    await expect(asUser(db, member1, (tx) => register(tx, c1, specialty, null))).rejects.toThrow(/FORBIDDEN/);
  });
});

describe("Bosqichdan bosqichga o‘tish", () => {
  it("majburiy bandlar tasdiqlanmaguncha o‘tib bo‘lmaydi", async () => {
    await expect(asUser(db, secretary1, (tx) => tx.query("select public.wf_advance($1)", [app]))).rejects.toThrow(/WF_REQUIREMENTS_MISSING/);
  });

  it("REST orqali to‘g‘ridan-to‘g‘ri bosqichni o‘zgartirish bloklanadi", async () => {
    await expect(asUser(db, secretary1, (tx) => tx.query(
      `update public.applicant_workflows set current_stage_id = (select id from public.workflow_stages where code = 'DEFENSE' limit 1) where applicant_id = $1`, [app],
    ))).rejects.toThrow(/WF_TRANSITION_REQUIRED/);
    await expect(asUser(db, secretary1, (tx) => tx.query(
      `update public.applicant_stage_statuses set status = 'COMPLETED' where applicant_workflow_id = (select id from public.applicant_workflows where applicant_id = $1)`, [app],
    ))).rejects.toThrow(/WF_TRANSITION_REQUIRED/);
  });

  it("kelajakdagi bosqich bandini belgilab bo‘lmaydi", async () => {
    await expect(asUser(db, secretary1, (tx) => tx.query("select public.wf_set_check($1,'DEFENSE_PROTOCOL','approved',null)", [app]))).rejects.toThrow(/WF_FUTURE_STAGE/);
  });

  it("bandlar tasdiqlangach keyingi bosqichga o‘tadi va tarix yoziladi", async () => {
    await approveAll("REGISTRATION");
    await asUser(db, secretary1, (tx) => tx.query("select public.wf_advance($1)", [app]));
    expect((await overview(app)).current_stage_code).toBe("DOCUMENT_SUBMISSION");
    const t = await db.query<{ n: number }>("select count(*)::int n from public.v_applicant_transitions where applicant_id = $1", [app]);
    expect(t.rows[0].n).toBe(2);
  });

  it("boshqa kengash kotibi bosqichni o‘zgartira olmaydi", async () => {
    await expect(asUser(db, secretary2, (tx) => tx.query("select public.wf_advance($1, true, 'Boshqa kengashdan urinish')", [app]))).rejects.toThrow(/WF_NOT_FOUND|FORBIDDEN/);
  });

  it("istisno faqat >= 10 belgili sabab bilan; tarixda is_exception=true", async () => {
    await expect(asUser(db, secretary1, (tx) => tx.query("select public.wf_advance($1, true, 'qisqa')", [app]))).rejects.toThrow(/WF_REASON_REQUIRED/);
    await asUser(db, secretary1, (tx) => tx.query("select public.wf_advance($1, true, 'Hujjatlar qog‘oz shaklida qabul qilingan')", [app]));
    expect((await overview(app)).current_stage_code).toBe("PRELIMINARY_EXPERTISE");
    const t = await db.query<{ is_exception: boolean; reason: string }>(
      "select is_exception, reason from public.v_applicant_transitions where applicant_id = $1 order by created_at desc limit 1", [app]);
    expect(t.rows[0]).toEqual({ is_exception: true, reason: "Hujjatlar qog‘oz shaklida qabul qilingan" });
  });

  it("joriy bosqich bandi qaytarilsa — REVISION_REQUIRED va talabgorga bildirishnoma", async () => {
    await expect(asUser(db, secretary1, (tx) => tx.query("select public.wf_set_check($1,'ANTIPLAGIARISM','returned',null)", [app]))).rejects.toThrow();
    await asUser(db, secretary1, (tx) => tx.query("select public.wf_set_check($1,'ANTIPLAGIARISM','returned','Hisobot ilova qilinmagan')", [app]));
    expect((await overview(app)).current_stage_status).toBe("REVISION_REQUIRED");
    const n = await db.query<{ n: number }>("select count(*)::int n from public.notifications where user_id = $1 and type = 'workflow.transition'", [applicantUser]);
    expect(n.rows[0].n).toBeGreaterThanOrEqual(1);
  });

  it("ortga qaytarish faqat sabab bilan va faqat oldingi bosqichga", async () => {
    await expect(asUser(db, secretary1, (tx) => tx.query("select public.wf_return($1,'REGISTRATION','')", [app]))).rejects.toThrow(/WF_REASON_REQUIRED/);
    await expect(asUser(db, secretary1, (tx) => tx.query("select public.wf_return($1,'DEFENSE','Noto‘g‘ri yo‘nalish sinovi')", [app]))).rejects.toThrow(/WF_INVALID_TARGET/);
    await asUser(db, secretary1, (tx) => tx.query("select public.wf_return($1,'DOCUMENT_SUBMISSION','Diplom nusxasi tasdiqlanmagan')", [app]));
    const o = await overview(app);
    expect(o).toMatchObject({ current_stage_code: "DOCUMENT_SUBMISSION", current_stage_status: "REVISION_REQUIRED" });
  });

  it("deadline o‘tsa holat OVERDUE ko‘rinadi; COMPLETED ni qo‘lda o‘rnatib bo‘lmaydi", async () => {
    await asUser(db, secretary1, (tx) => tx.query("select public.wf_update_stage($1,'IN_PROGRESS', public.wf_today() - 3, $2, 'Muddat sinovi')", [app, secretary1]));
    expect((await overview(app)).current_stage_status).toBe("OVERDUE");
    await expect(asUser(db, secretary1, (tx) => tx.query("select public.wf_update_stage($1,'COMPLETED', null, null, null)", [app]))).rejects.toThrow(/WF_INVALID_STATUS/);
    await expect(asUser(db, secretary1, (tx) => tx.query("select public.wf_update_stage($1,'IN_PROGRESS', null, $2, null)", [app, secretary2]))).rejects.toThrow(/WF_INVALID_RESPONSIBLE/);
  });

  it("wf_mark_overdue faqat service role uchun", async () => {
    await expect(asUser(db, secretary1, (tx) => tx.query("select public.wf_mark_overdue()"))).rejects.toThrow(/permission denied/);
  });
});

describe("Kirish va yaxlitlik", () => {
  it("talabgor faqat o‘z workflow’ini ko‘radi", async () => {
    const rows = await asUser(db, applicantUser, (tx) => tx.query<{ applicant_id: string }>("select distinct applicant_id from public.v_applicant_stage_states"));
    expect(rows.rows.map((r) => r.applicant_id)).toEqual([app]);
    const t = await asUser(db, applicantUser, (tx) => tx.query<{ n: number }>("select count(*)::int n from public.v_applicant_transitions"));
    expect(t.rows[0].n).toBeGreaterThan(0);
  });

  it("talabgor o‘z bosqichini o‘zgartira olmaydi", async () => {
    await expect(asUser(db, applicantUser, (tx) => tx.query("select public.wf_advance($1, true, 'O‘zim o‘tkazmoqchiman')", [app]))).rejects.toThrow(/WF_NOT_FOUND|FORBIDDEN/);
  });

  it("o‘tish tarixini o‘zgartirib yoki o‘chirib bo‘lmaydi (hatto superuser ham)", async () => {
    await expect(db.query("update public.stage_transitions set reason = 'o‘zgartirildi'")).rejects.toThrow(/faqat qo‘shish/);
    await expect(db.query("delete from public.stage_transitions")).rejects.toThrow(/faqat qo‘shish/);
  });
});
