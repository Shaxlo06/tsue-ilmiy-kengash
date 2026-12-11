// RLS / RBAC / Cross-Council testlari — haqiqiy migratsiyalar PGlite'da bajariladi.
import { beforeAll, describe, expect, it } from "vitest";
import { asUser, councilIds, createDb, createUser, type Db } from "./harness";

let db: Db;
let c1: string, c2: string;
let superAdmin: string, rector: string, secretary1: string, secretary2: string, chair2: string, member1: string, applicantUser: string, outsider: string;
let app1: string, app2: string, specialty: string;

async function insertApplicant(councilId: string, profileId: string | null, name: string) {
  const r = await db.query<{ id: string }>(
    "insert into public.applicants (organization_id, council_id, profile_id, full_name, degree_type, specialty_id) values ($1,$2,$3,$4,'PHD',$5) returning id",
    [db.orgId, councilId, profileId, name, specialty],
  );
  return r.rows[0].id;
}

beforeAll(async () => {
  db = await createDb();
  [c1, c2] = await councilIds(db);
  specialty = (await db.query<{ id: string }>("select id from public.specialties where code = '08.00.07'")).rows[0].id;
  superAdmin = await createUser(db, "superadmin", [{ role: "SUPER_ADMIN", council_id: null }]);
  rector = await createUser(db, "rektor.001", [{ role: "UNIVERSITY_ADMIN", council_id: null }]);
  secretary1 = await createUser(db, "kotib.2301", [{ role: "SCIENTIFIC_SECRETARY", council_id: c1 }]);
  secretary2 = await createUser(db, "kotib.2302", [{ role: "SCIENTIFIC_SECRETARY", council_id: c2 }]);
  chair2 = await createUser(db, "rais.2302", [{ role: "COUNCIL_CHAIR", council_id: c2 }]);
  member1 = await createUser(db, "azo.2301.001", [{ role: "COUNCIL_MEMBER", council_id: c1 }]);
  applicantUser = await createUser(db, "phd.2026.0001", [{ role: "APPLICANT", council_id: c1 }]);
  outsider = await createUser(db, "nobody.001", []);
  app1 = await insertApplicant(c1, applicantUser, "Talabgor Bir");
  await insertApplicant(c1, null, "Talabgor Ikki");
  app2 = await insertApplicant(c2, null, "Talabgor Uch");
});

describe("Migratsiyalar va seed", () => {
  it("barcha public jadvallarda RLS yoqilgan (deny-by-default)", async () => {
    const r = await db.query<{ relname: string }>(
      "select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity",
    );
    expect(r.rows.map((x) => x.relname)).toEqual([]);
  });

  it("asosiy jadvallar soni master prompt ro‘yxatini qamrab oladi", async () => {
    const r = await db.query<{ n: number }>("select count(*)::int as n from pg_tables where schemaname = 'public'");
    expect(r.rows[0].n).toBeGreaterThanOrEqual(70);
  });

  it("5 ta kengash, 11 ixtisoslik va 19 bosqichli standart workflow yuklangan", async () => {
    expect((await db.query<{ n: number }>("select count(*)::int n from public.councils")).rows[0].n).toBe(5);
    expect((await db.query<{ n: number }>("select count(*)::int n from public.specialties")).rows[0].n).toBe(11);
    expect((await db.query<{ n: number }>("select count(*)::int n from public.v_default_workflow_stages")).rows[0].n).toBe(19);
    const unverified = await db.query<{ n: number }>("select count(*)::int n from public.councils where config_verified");
    expect(unverified.rows[0].n).toBe(0); // OAK qarori bilan tasdiqlanmaguncha
  });
});

describe("Cross-Council kirish", () => {
  it("ilmiy kotib faqat o‘z kengashi talabgorlarini ko‘radi", async () => {
    const rows = await asUser(db, secretary1, (tx) => tx.query<{ council_id: string }>("select council_id from public.applicants"));
    expect(rows.rows.length).toBe(2);
    expect(rows.rows.every((r) => r.council_id === c1)).toBe(true);
  });

  it("ikkinchi kengash kotibi birinchi kengash talabgorlarini ko‘rmaydi", async () => {
    const rows = await asUser(db, secretary2, (tx) => tx.query<{ id: string }>("select id from public.applicants"));
    expect(rows.rows.map((r) => r.id)).toEqual([app2]);
  });

  it("ilmiy kotib boshqa kengashga talabgor qo‘sha olmaydi", async () => {
    await expect(
      asUser(db, secretary1, (tx) =>
        tx.query("insert into public.applicants (organization_id, council_id, full_name, degree_type, specialty_id) values ($1,$2,'X','PHD',$3)", [db.orgId, c2, specialty]),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("ilmiy kotib o‘z kengashiga talabgor qo‘sha oladi", async () => {
    const r = await asUser(db, secretary1, (tx) =>
      tx.query<{ id: string }>("insert into public.applicants (organization_id, council_id, full_name, degree_type, specialty_id) values ($1,$2,'Yangi','DSC',$3) returning id", [db.orgId, c1, specialty]),
    );
    expect(r.rows).toHaveLength(1);
  });

  it("boshqa kengash talabgorini yangilash ta’sirsiz (0 qator)", async () => {
    const r = await asUser(db, secretary1, (tx) => tx.query("update public.applicants set full_name = 'Buzilgan' where id = $1", [app2]));
    expect(r.affectedRows).toBe(0);
  });

  it("kengash raisi boshqa kengashni ko‘rmaydi", async () => {
    const r = await asUser(db, chair2, (tx) => tx.query<{ id: string }>("select id from public.councils"));
    expect(r.rows.map((x) => x.id)).toEqual([c2]);
  });

  it("rektor (global) barcha kengash va talabgorlarni ko‘radi, lekin o‘zgartira olmaydi", async () => {
    const councils = await asUser(db, rector, (tx) => tx.query("select id from public.councils"));
    expect(councils.rows).toHaveLength(5);
    const apps = await asUser(db, rector, (tx) => tx.query("select id from public.applicants"));
    expect(apps.rows.length).toBeGreaterThanOrEqual(3);
    const upd = await asUser(db, rector, (tx) => tx.query("update public.councils set name = 'X' where id = $1", [c1]));
    expect(upd.affectedRows).toBe(0);
  });

  it("kengash a’zosi talabgorlar ro‘yxatini ko‘rmaydi (applicants.view yo‘q)", async () => {
    const r = await asUser(db, member1, (tx) => tx.query("select id from public.applicants"));
    expect(r.rows).toHaveLength(0);
  });

  it("rolsiz foydalanuvchi hech narsa ko‘rmaydi", async () => {
    const r = await asUser(db, outsider, (tx) => tx.query("select id from public.councils"));
    expect(r.rows).toHaveLength(0);
  });
});

describe("Talabgor kirishi", () => {
  it("talabgor faqat o‘zining yozuvini ko‘radi", async () => {
    const r = await asUser(db, applicantUser, (tx) => tx.query<{ id: string }>("select id from public.applicants"));
    expect(r.rows.map((x) => x.id)).toEqual([app1]);
  });

  it("talabgor o‘z yozuvini o‘zgartira olmaydi", async () => {
    const r = await asUser(db, applicantUser, (tx) => tx.query("update public.applicants set full_name = 'X' where id = $1", [app1]));
    expect(r.affectedRows).toBe(0);
  });

  it("v_applicant_overview ko‘rinishi RLS’ni meros qiladi", async () => {
    const r = await asUser(db, applicantUser, (tx) => tx.query<{ id: string }>("select id from public.v_applicant_overview"));
    expect(r.rows.map((x) => x.id)).toEqual([app1]);
  });
});

describe("Taqrizchi kirishi", () => {
  it("opponent faqat o‘ziga biriktirilgan talabgorni ko‘radi", async () => {
    const reviewerUser = await createUser(db, "opponent.2302.001", [{ role: "REVIEWER", council_id: c2 }]);
    const rv = await db.query<{ id: string }>("insert into public.reviewers (organization_id, profile_id, full_name) values ($1,$2,'Opponent') returning id", [db.orgId, reviewerUser]);
    await db.query("insert into public.reviewer_assignments (organization_id, council_id, applicant_id, reviewer_id, category) values ($1,$2,$3,$4,'OFFICIAL_OPPONENT')", [db.orgId, c2, app2, rv.rows[0].id]);
    const r = await asUser(db, reviewerUser, (tx) => tx.query<{ id: string }>("select id from public.applicants"));
    expect(r.rows.map((x) => x.id)).toEqual([app2]);
  });
});

describe("RBAC: boshqaruv amallari", () => {
  it("ilmiy kotib kengash pasportini o‘zgartira olmaydi", async () => {
    const r = await asUser(db, secretary1, (tx) => tx.query("update public.councils set name = 'X' where id = $1", [c1]));
    expect(r.affectedRows).toBe(0);
  });

  it("super admin kengash yarata va ixtisoslik biriktira oladi", async () => {
    const id = await asUser(db, superAdmin, async (tx) => {
      const c = await tx.query<{ id: string }>("insert into public.councils (organization_id, number, code, name) values ($1, 6, 'TEST.6', 'Bir martalik kengash') returning id", [db.orgId]);
      await tx.query("select public.set_council_specialties($1, $2::jsonb)", [c.rows[0].id, JSON.stringify([{ specialty_id: specialty, kind: "one_time", degree_phd: true, degree_dsc: false }])]);
      return c.rows[0].id;
    });
    const cs = await db.query("select kind from public.council_specialties where council_id = $1 and deleted_at is null", [id]);
    expect(cs.rows).toEqual([{ kind: "one_time" }]);
  });

  it("kotib set_council_specialties chaqira olmaydi", async () => {
    await expect(asUser(db, secretary1, (tx) => tx.query("select public.set_council_specialties($1, '[]'::jsonb)", [c1]))).rejects.toThrow(/Ruxsat/);
  });

  it("faqat users.manage rol biriktiradi (kotib o‘ziga super admin bera olmaydi)", async () => {
    await expect(
      asUser(db, secretary1, (tx) => tx.query("insert into public.user_role_assignments (organization_id, user_id, role) values ($1,$2,'SUPER_ADMIN')", [db.orgId, secretary1])),
    ).rejects.toThrow(/row-level security/);
  });

  it("global rol kengashga, kengash roli kengashsiz biriktirilmaydi (CHECK)", async () => {
    await expect(db.query("insert into public.user_role_assignments (organization_id, user_id, role, council_id) values ($1,$2,'SUPER_ADMIN',$3)", [db.orgId, outsider, c1])).rejects.toThrow(/ura_scope_ck/);
    await expect(db.query("insert into public.user_role_assignments (organization_id, user_id, role) values ($1,$2,'COUNCIL_MEMBER')", [db.orgId, outsider])).rejects.toThrow(/ura_scope_ck/);
  });

  it("oxirgi Super Admin rolini bekor qilib bo‘lmaydi", async () => {
    await expect(db.query("update public.user_role_assignments set is_active = false where user_id = $1 and role = 'SUPER_ADMIN'", [superAdmin])).rejects.toThrow(/Oxirgi Super Admin/);
  });

  it("kengash OAK qarorisiz 'tasdiqlangan' deb belgilanmaydi", async () => {
    await expect(db.query("update public.councils set config_verified = true where id = $1", [c1])).rejects.toThrow(/councils_verified_ck/);
  });
});

describe("Audit va yaxlitlik", () => {
  it("authenticated foydalanuvchi audit jurnaliga yoza olmaydi", async () => {
    await expect(asUser(db, superAdmin, (tx) => tx.query("insert into public.audit_logs (action, entity_type) values ('x','y')"))).rejects.toThrow(/row-level security/);
  });

  it("audit yozuvlarini o‘zgartirish va o‘chirish bloklangan", async () => {
    await db.query("insert into public.audit_logs (action, entity_type) values ('test.action','test')");
    await expect(db.query("update public.audit_logs set action = 'x'")).rejects.toThrow(/o‘zgartirilmaydi/);
    await expect(db.query("delete from public.audit_logs")).rejects.toThrow(/o‘zgartirilmaydi/);
  });

  it("istisno tariqasidagi bosqich o‘tishida sabab majburiy", async () => {
    const st = await db.query<{ id: string; template_version_id: string }>("select s.id, s.template_version_id from public.workflow_stages s order by stage_order limit 2");
    const wf = await db.query<{ id: string }>("insert into public.applicant_workflows (organization_id, council_id, applicant_id, template_version_id, current_stage_id) values ($1,$2,$3,$4,$5) returning id", [db.orgId, c1, app1, st.rows[0].template_version_id, st.rows[0].id]);
    await expect(
      db.query("insert into public.stage_transitions (organization_id, council_id, applicant_workflow_id, from_stage_id, to_stage_id, to_status, is_exception, created_by) values ($1,$2,$3,$4,$5,'IN_PROGRESS',true,$6)", [db.orgId, c1, wf.rows[0].id, st.rows[0].id, st.rows[1].id, secretary1]),
    ).rejects.toThrow(/stage_transitions_reason_ck/);
  });

  it("bir xonaga bir vaqtda ikki himoya belgilanmaydi", async () => {
    await db.query("insert into public.defenses (organization_id, council_id, applicant_id, scheduled_at, ends_at, room) values ($1,$2,$3,'2027-01-10 10:00+05','2027-01-10 12:00+05','A-301')", [db.orgId, c1, app1]);
    await expect(
      db.query("insert into public.defenses (organization_id, council_id, applicant_id, scheduled_at, ends_at, room) values ($1,$2,$3,'2027-01-10 11:00+05','2027-01-10 13:00+05','A-301')", [db.orgId, c2, app2]),
    ).rejects.toThrow(/defenses_room_overlap_ex/);
  });

  it("tasdiqlangan (qulflangan) hujjatga yangi versiya qo‘shilmaydi", async () => {
    const dt = await db.query<{ id: string }>("select id from public.document_types where organization_id = $1 and code = 'DISSERTATION'", [db.orgId]);
    const d = await db.query<{ id: string }>("insert into public.documents (organization_id, council_id, applicant_id, document_type_id, title, is_locked) values ($1,$2,$3,$4,'Dissertatsiya',true) returning id", [db.orgId, c1, app1, dt.rows[0].id]);
    await expect(
      db.query("insert into public.document_versions (organization_id, council_id, document_id, version, storage_path, file_name, mime_type, size_bytes, checksum_sha256) values ($1,$2,$3,2,'p','f.pdf','application/pdf',10,$4)", [db.orgId, c1, d.rows[0].id, "a".repeat(64)]),
    ).rejects.toThrow(/Tasdiqlangan hujjat/);
  });

  it("storage bucketlari private", async () => {
    const r = await db.query<{ n: number }>("select count(*)::int n from storage.buckets where public");
    expect(r.rows[0].n).toBe(0);
  });
});
