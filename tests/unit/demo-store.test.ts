import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { DemoStore } from "@/lib/data/demo-store";

let dir: string;
let store: DemoStore;
const actor = { id: "actor", username: "tester" };

beforeAll(() => {
  dir = mkdtempSync(path.join(tmpdir(), "tsue-demo-"));
  store = new DemoStore(dir);
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("DemoStore seed", () => {
  it("5 kengash, 11 ixtisoslik, credentials fayli; parol xeshi ochiq saqlanmaydi", async () => {
    const db = await store.load();
    expect(db.councils).toHaveLength(5);
    expect(db.specialties).toHaveLength(11);
    expect(db.councils.every((c) => c.is_demo && !c.config_verified)).toBe(true);
    expect(existsSync(path.join(dir, "credentials.txt"))).toBe(true);
    const raw = readFileSync(path.join(dir, "db.json"), "utf8");
    const creds = readFileSync(path.join(dir, "credentials.txt"), "utf8");
    const firstPw = creds.split("\n").find((l) => l.startsWith("superadmin"))!.split(/\s+/)[1];
    expect(raw).not.toContain(firstPw);
  });
});

describe("Kengashlar CRUD", () => {
  it("yaratish, takror shifrni rad etish, tahrirlash, arxivlash", async () => {
    const input = { number: 6, code: "TEST.6", name: "Test kengash", oak_decision_number: null, oak_decision_date: null, term_start: null, term_end: null, chair_id: null, deputy_chair_id: null, secretary_id: null, is_one_time: true, degree_phd: true, degree_dsc: false, config_verified: false };
    const c = await store.createCouncil(input, actor);
    await expect(store.createCouncil({ ...input, code: "test.6" }, actor)).rejects.toThrow(/mavjud/);
    await store.updateCouncil(c.id, { ...input, name: "Yangi nom" }, actor);
    expect((await store.getCouncil(c.id))?.name).toBe("Yangi nom");
    await store.setCouncilStatus(c.id, "archived", actor);
    expect((await store.listCouncils({ councilIds: null })).some((x) => x.id === c.id)).toBe(false);
    expect((await store.listCouncils({ councilIds: null, includeArchived: true })).some((x) => x.id === c.id)).toBe(true);
    const logs = await store.listAuditLogs({ councilIds: null });
    expect(logs.map((l) => l.action)).toEqual(expect.arrayContaining(["council.create", "council.update", "council.archive"]));
  });
  it("ixtisosliklarni biriktirish va dublikatni rad etish", async () => {
    const [c] = await store.listCouncils({ councilIds: null });
    const sp = await store.listSpecialties();
    await store.setCouncilSpecialties(c.id, [{ specialty_id: sp[0].id, kind: "one_time", degree_phd: true, degree_dsc: false }], actor);
    expect((await store.getCouncil(c.id))?.specialties).toHaveLength(1);
    await expect(store.setCouncilSpecialties(c.id, [{ specialty_id: sp[0].id, kind: "permanent", degree_phd: true, degree_dsc: true }, { specialty_id: sp[0].id, kind: "permanent", degree_phd: true, degree_dsc: true }], actor)).rejects.toThrow(/takrorlangan/);
  });
  it("faol kengashga biriktirilgan ixtisoslikni arxivlab bo‘lmaydi", async () => {
    const [c] = await store.listCouncils({ councilIds: null });
    await expect(store.setSpecialtyStatus(c.specialties[0].specialty_id, "archived", actor)).rejects.toThrow(/biriktirilgan/);
  });
  it("kengash filtri (cross-council)", async () => {
    const all = await store.listCouncils({ councilIds: null });
    expect(await store.listCouncils({ councilIds: [all[1].id] })).toHaveLength(1);
    expect(await store.listCouncils({ councilIds: [] })).toHaveLength(0);
    const apps = await store.listApplicants({ councilIds: [all[1].id] });
    expect(apps.every((a) => a.council_id === all[1].id)).toBe(true);
  });
});

describe("Foydalanuvchilar va autentifikatsiya", () => {
  it("hisob yaratish → majburiy parol almashtirish → login", async () => {
    const { profile, tempPassword } = await store.createUser({ username: "azo.2399.001", full_name: "Test A’zo", email: null, phone: null, academic_degree: null, academic_title: null, position: null }, actor);
    expect(profile.must_change_password).toBe(true);
    expect(tempPassword.length).toBeGreaterThanOrEqual(16);
    await expect(store.createUser({ ...profile, username: "azo.2399.001" }, actor)).rejects.toThrow(/band/);
    const ok = await store.verifyCredentials("AZO.2399.001", tempPassword, null);
    expect(ok.ok).toBe(true);
    await store.changeOwnPassword(profile.id, tempPassword, "New-Strong-Pass-2026");
    expect((await store.getUser(profile.id))?.must_change_password).toBe(false);
    expect((await store.verifyCredentials("azo.2399.001", tempPassword, null)).ok).toBe(false);
  });
  it("5 ta xato urinishdan keyin vaqtincha bloklanadi", async () => {
    const { profile, tempPassword } = await store.createUser({ username: "lock.test", full_name: "Lock Test", email: null, phone: null, academic_degree: null, academic_title: null, position: null }, actor);
    for (let i = 0; i < 5; i++) await store.verifyCredentials("lock.test", "wrong", null);
    const r = await store.verifyCredentials("lock.test", tempPassword, null);
    expect(r).toMatchObject({ ok: false, reason: "locked" });
    await store.unlockUser(profile.id, actor);
    expect((await store.verifyCredentials("lock.test", tempPassword, null)).ok).toBe(true);
  });
  it("bloklangan hisob holati faqat to‘g‘ri paroldan keyin oshkor bo‘ladi", async () => {
    const { profile, tempPassword } = await store.createUser({ username: "block.test", full_name: "Block Test", email: null, phone: null, academic_degree: null, academic_title: null, position: null }, actor);
    await store.setUserStatus(profile.id, "blocked", actor);
    expect(await store.verifyCredentials("block.test", "wrong", null)).toMatchObject({ reason: "invalid" });
    expect(await store.verifyCredentials("block.test", tempPassword, null)).toMatchObject({ reason: "blocked" });
  });
  it("parol tiklash sessiyalarni bekor qiladi va audit logga parol yozilmaydi", async () => {
    const u = (await store.listUsers()).find((x) => x.username === "kotib.2301")!;
    const s = await store.createSession(u.id, { ip: null, user_agent: "test" });
    const temp = await store.resetPassword(u.id, actor);
    expect((await store.getSession(s.id))?.revoked_at).not.toBeNull();
    const logs = JSON.stringify(await store.listAuditLogs({ councilIds: null, limit: 5000 }));
    expect(logs).not.toContain(temp);
  });
  it("rol biriktirish doirasi va oxirgi Super Admin himoyasi", async () => {
    const u = (await store.listUsers()).find((x) => x.username === "azo.2399.001")!;
    await expect(store.addAssignment(u.id, "COUNCIL_MEMBER", null, actor)).rejects.toThrow(/kengash/);
    const [c] = await store.listCouncils({ councilIds: null });
    await store.addAssignment(u.id, "COUNCIL_MEMBER", c.id, actor);
    await expect(store.addAssignment(u.id, "COUNCIL_MEMBER", c.id, actor)).rejects.toThrow(/allaqachon/);
    const sa = (await store.listAssignments()).find((a) => a.role === "SUPER_ADMIN")!;
    await expect(store.removeAssignment(sa.id, actor)).rejects.toThrow(/Oxirgi Super Admin/);
  });
});

describe("DemoStore workflow", () => {
  it("1-versiyadagi demo baza workflow ma’lumotlari bilan yangilanadi (ma’lumot yo‘qolmaydi)", async () => {
    const { writeFileSync } = await import("node:fs");
    const db = await store.load();
    const v1 = {
      ...db,
      version: 1,
      stage_requirements: undefined,
      // 1-versiyada workflow maydonlari bo'lmagan
      applicants: db.applicants.map((a) => {
        const rest: Record<string, unknown> = { ...a };
        for (const k of ["stages", "checks", "transitions", "birth_date", "performing_organization", "template_version", "archived"]) delete rest[k];
        return rest;
      }),
    };
    const dir2 = mkdtempSync(path.join(tmpdir(), "tsue-demo-v1-"));
    writeFileSync(path.join(dir2, "db.json"), JSON.stringify(v1));
    const upgraded = await new DemoStore(dir2).load();
    expect(upgraded.version).toBe(2);
    expect(upgraded.applicants).toHaveLength(db.applicants.length);
    expect(upgraded.applicants.every((a) => a.stages.length === 19 && a.transitions.length > 0)).toBe(true);
    expect(upgraded.stage_requirements.length).toBe(42);
    rmSync(dir2, { recursive: true, force: true });
  });

  it("kengashga tegishli bo‘lmagan ixtisoslik va bandlarsiz o‘tish rad etiladi", async () => {
    const db = await store.load();
    const c = db.councils[0];
    const foreign = db.specialties.find((s) => !c.specialties.some((x) => x.specialty_id === s.id))!;
    const base = { council_id: c.id, full_name: "Sinov Talabgor", birth_date: null, degree_type: "PHD" as const, dissertation_title: "Sinov mavzusi uzunroq", supervisor_name: null, performing_organization: null, profile_id: null };
    await expect(store.createApplicant({ ...base, specialty_id: foreign.id }, actor)).rejects.toThrow(/biriktirilmagan/);
    const a = await store.createApplicant({ ...base, specialty_id: c.specialties[0].specialty_id }, actor);
    expect(a.current_stage_code).toBe("REGISTRATION");
    await expect(store.advanceStage(a.id, { exception: false, reason: null }, actor)).rejects.toThrow(/Majburiy bandlar/);
    await store.setRequirementCheck(a.id, "PERSONAL_DATA", "approved", null, actor);
    await store.setRequirementCheck(a.id, "SUPERVISOR_ASSIGNED", "approved", null, actor);
    await store.advanceStage(a.id, { exception: false, reason: null }, actor);
    const after = await store.getApplicant(a.id);
    expect(after?.current_stage_code).toBe("DOCUMENT_SUBMISSION");
    expect(after?.transitions).toHaveLength(2);
    expect((await store.listAuditLogs({ councilIds: null, action: "workflow." })).length).toBeGreaterThanOrEqual(3);
  });
});
