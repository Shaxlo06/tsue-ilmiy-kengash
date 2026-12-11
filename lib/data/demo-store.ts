import "server-only";
// LOKAL DEMO OMBORI. Production'da ishlamaydi (lib/env.ts assertDemoAllowed).
// Ma'lumotlar .demo-data/db.json faylida saqlanadi (gitignore'da).
// Bu ombor RLS'ga ega emas: ruxsatlar server action'larda requirePermission orqali tekshiriladi.
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type {
  Applicant,
  ApplicantDetail,
  AuditLog,
  AccountStatus,
  Council,
  CouncilSpecialty,
  Notification,
  Organization,
  Profile,
  RecordStatus,
  Role,
  RoleAssignment,
  RequirementStatus,
  Specialty,
  StageRequirement,
  StageTransition,
  WorkflowStageDef,
} from "@/types/domain";
import {
  StoreError,
  type Actor,
  type ApplicantFilter,
  type ApplicantInput,
  type StagePatch,
  type CouncilInput,
  type DataStore,
  type SessionRecord,
  type SpecialtyInput,
  type UserInput,
} from "./store";
import { assertDemoAllowed } from "@/lib/env";
import { generateTemporaryPassword, hashPassword, verifyPassword } from "@/lib/security/password";
import { USERNAME_RE } from "@/lib/security/username";
import { validateAssignmentScope } from "@/lib/auth/permissions";
import { applicantBuckets } from "@/features/applicants/phase";
import { buildDemoSeed } from "./demo-seed";
import { hydrateDemoApplicant } from "./demo-workflow";
import {
  effectiveStatus,
  initialStageStates,
  planAdvance,
  planRequirementCheck,
  planReturn,
  planStageUpdate,
  sortedStages,
  todayIso,
  WorkflowError,
  type TransitionPlan,
} from "@/features/workflow/engine";
import { INITIAL_STAGE_REQUIREMENTS, INITIAL_WORKFLOW_STAGES } from "@/features/councils/initial-config";

export interface DemoDb {
  version: 2;
  organization: Organization;
  specialties: Specialty[];
  councils: Council[];
  profiles: Profile[];
  password_hashes: Record<string, string>;
  assignments: RoleAssignment[];
  workflow_stages: WorkflowStageDef[];
  stage_requirements: StageRequirement[];
  applicants: ApplicantDetail[];
  audit_logs: AuditLog[];
  notifications: Notification[];
  sessions: SessionRecord[];
}

const now = () => new Date().toISOString();

export class DemoStore implements DataStore {
  readonly mode = "demo" as const;
  private db: DemoDb | null = null;
  private writing: Promise<void> = Promise.resolve();

  constructor(private dir: string) {
    assertDemoAllowed();
  }

  get file() {
    return path.join(this.dir, "db.json");
  }

  /** Testlar uchun: xotiradagi bazani to'g'ridan-to'g'ri o'rnatish */
  async load(): Promise<DemoDb> {
    if (this.db) return this.db;
    try {
      this.db = JSON.parse(await fs.readFile(this.file, "utf8")) as DemoDb;
      if ((this.db.version as number) < 2) await this.upgradeToV2(this.db);
    } catch (e) {
      if (this.db) throw e;
      const { db, credentials } = await buildDemoSeed();
      this.db = db;
      await this.persist();
      const lines = [
        "TSUE Ilmiy Kengash — LOKAL DEMO hisoblari (faqat ishlab chiqish uchun).",
        "Bu fayl .gitignore'da. Parollar har bir yangi seed'da tasodifiy yaratiladi.",
        "",
        ...credentials.map((c) => `${c.username.padEnd(22)} ${c.password}   ${c.label}`),
      ];
      await fs.writeFile(path.join(this.dir, "credentials.txt"), lines.join("\n"), "utf8");
      console.info(`[demo] Demo baza yaratildi. Hisoblar: ${path.join(this.dir, "credentials.txt")}`);
    }
    return this.db!;
  }

  /** 1-versiyadagi demo bazani (7-bosqich) workflow ma'lumotlari bilan to'ldirish */
  private async upgradeToV2(db: DemoDb) {
    const today = todayIso();
    const sa = db.assignments.find((a) => a.role === "SUPER_ADMIN");
    const sys = db.profiles.find((p) => p.id === sa?.user_id) ?? db.profiles[0];
    db.workflow_stages = INITIAL_WORKFLOW_STAGES;
    db.stage_requirements = INITIAL_STAGE_REQUIREMENTS;
    db.applicants = (db.applicants as Applicant[]).map((a, i) =>
      hydrateDemoApplicant(a, db.workflow_stages, db.stage_requirements, today, i, { id: sys.id, name: sys.full_name }),
    );
    db.version = 2;
    await this.persist();
  }

  private async persist() {
    const snapshot = JSON.stringify(this.db, null, 2);
    this.writing = this.writing.then(async () => {
      await fs.mkdir(this.dir, { recursive: true });
      const tmp = `${this.file}.${process.pid}.tmp`;
      await fs.writeFile(tmp, snapshot, "utf8");
      await fs.rename(tmp, this.file);
    });
    await this.writing;
  }

  private async mutate<T>(fn: (db: DemoDb) => T | Promise<T>): Promise<T> {
    const db = await this.load();
    const result = await fn(db);
    await this.persist();
    return result;
  }

  private logEntry(db: DemoDb, actor: Actor | null, action: string, entity_type: string, entity_id: string | null, details: Record<string, unknown> = {}, council_id: string | null = null) {
    db.audit_logs.unshift({
      id: randomUUID(),
      actor_id: actor?.id ?? null,
      actor_username: actor?.username ?? null,
      action,
      entity_type,
      entity_id,
      council_id,
      details,
      ip: actor?.ip ?? null,
      created_at: now(),
    });
    if (db.audit_logs.length > 5000) db.audit_logs.length = 5000;
  }

  async getOrganization() {
    return (await this.load()).organization;
  }

  // ---------------- Kengashlar ----------------
  async listCouncils({ councilIds, includeArchived }: { councilIds: string[] | null; includeArchived?: boolean }) {
    const db = await this.load();
    return db.councils
      .filter((c) => includeArchived || c.status === "active")
      .filter((c) => councilIds === null || councilIds.includes(c.id))
      .sort((a, b) => a.number - b.number);
  }

  async getCouncil(id: string) {
    return (await this.load()).councils.find((c) => c.id === id) ?? null;
  }

  private assertCouncilUnique(db: DemoDb, input: CouncilInput, exceptId?: string) {
    const dup = db.councils.find((c) => c.id !== exceptId && c.code.toLowerCase() === input.code.toLowerCase());
    if (dup) throw new StoreError(`“${input.code}” shifrli kengash allaqachon mavjud`, "CONFLICT");
  }

  async createCouncil(input: CouncilInput, actor: Actor) {
    return this.mutate((db) => {
      this.assertCouncilUnique(db, input);
      const c: Council = {
        id: randomUUID(),
        organization_id: db.organization.id,
        ...input,
        status: "active",
        is_demo: true,
        specialties: [],
        created_at: now(),
        updated_at: now(),
        created_by: actor.id,
      };
      db.councils.push(c);
      this.logEntry(db, actor, "council.create", "council", c.id, { code: c.code }, c.id);
      return c;
    });
  }

  async updateCouncil(id: string, input: CouncilInput, actor: Actor) {
    return this.mutate((db) => {
      const c = db.councils.find((x) => x.id === id);
      if (!c) throw new StoreError("Kengash topilmadi", "NOT_FOUND");
      this.assertCouncilUnique(db, input, id);
      const changed = Object.keys(input).filter(
        (k) => (c as unknown as Record<string, unknown>)[k] !== (input as unknown as Record<string, unknown>)[k],
      );
      Object.assign(c, input, { updated_at: now() });
      this.logEntry(db, actor, "council.update", "council", id, { changed }, id);
      return c;
    });
  }

  async setCouncilStatus(id: string, status: RecordStatus, actor: Actor) {
    await this.mutate((db) => {
      const c = db.councils.find((x) => x.id === id);
      if (!c) throw new StoreError("Kengash topilmadi", "NOT_FOUND");
      c.status = status;
      c.updated_at = now();
      this.logEntry(db, actor, status === "archived" ? "council.archive" : "council.restore", "council", id, {}, id);
    });
  }

  async setCouncilSpecialties(id: string, items: CouncilSpecialty[], actor: Actor) {
    await this.mutate((db) => {
      const c = db.councils.find((x) => x.id === id);
      if (!c) throw new StoreError("Kengash topilmadi", "NOT_FOUND");
      const known = new Set(db.specialties.map((s) => s.id));
      if (items.some((i) => !known.has(i.specialty_id))) throw new StoreError("Noma’lum ixtisoslik");
      const ids = items.map((i) => i.specialty_id);
      if (new Set(ids).size !== ids.length) throw new StoreError("Ixtisoslik takrorlangan");
      c.specialties = items;
      c.updated_at = now();
      this.logEntry(db, actor, "council.specialties.set", "council", id, { count: items.length }, id);
    });
  }

  // ---------------- Ixtisosliklar ----------------
  async listSpecialties(opts?: { includeArchived?: boolean }) {
    const db = await this.load();
    return db.specialties
      .filter((s) => opts?.includeArchived || s.status === "active")
      .sort((a, b) => a.code.localeCompare(b.code));
  }

  async createSpecialty(input: SpecialtyInput, actor: Actor) {
    return this.mutate((db) => {
      if (db.specialties.some((s) => s.code === input.code))
        throw new StoreError(`“${input.code}” shifrli ixtisoslik mavjud`, "CONFLICT");
      const s: Specialty = { id: randomUUID(), ...input, status: "active", created_at: now(), updated_at: now() };
      db.specialties.push(s);
      this.logEntry(db, actor, "specialty.create", "specialty", s.id, { code: s.code });
      return s;
    });
  }

  async updateSpecialty(id: string, input: SpecialtyInput, actor: Actor) {
    return this.mutate((db) => {
      const s = db.specialties.find((x) => x.id === id);
      if (!s) throw new StoreError("Ixtisoslik topilmadi", "NOT_FOUND");
      if (db.specialties.some((x) => x.id !== id && x.code === input.code))
        throw new StoreError(`“${input.code}” shifrli ixtisoslik mavjud`, "CONFLICT");
      Object.assign(s, input, { updated_at: now() });
      this.logEntry(db, actor, "specialty.update", "specialty", id, { code: s.code });
      return s;
    });
  }

  async setSpecialtyStatus(id: string, status: RecordStatus, actor: Actor) {
    await this.mutate((db) => {
      const s = db.specialties.find((x) => x.id === id);
      if (!s) throw new StoreError("Ixtisoslik topilmadi", "NOT_FOUND");
      if (status === "archived" && db.councils.some((c) => c.status === "active" && c.specialties.some((cs) => cs.specialty_id === id)))
        throw new StoreError("Ixtisoslik faol kengashga biriktirilgan. Avval kengashdan ajrating.", "CONFLICT");
      s.status = status;
      s.updated_at = now();
      this.logEntry(db, actor, `specialty.${status === "archived" ? "archive" : "restore"}`, "specialty", id);
    });
  }

  // ---------------- Foydalanuvchilar ----------------
  async listUsers() {
    return [...(await this.load()).profiles].sort((a, b) => a.username.localeCompare(b.username));
  }

  async getUser(id: string) {
    return (await this.load()).profiles.find((p) => p.id === id) ?? null;
  }

  async findUserByUsername(username: string) {
    const u = username.trim().toLowerCase();
    return (await this.load()).profiles.find((p) => p.username === u) ?? null;
  }

  async listAssignments(userId?: string) {
    const db = await this.load();
    return db.assignments.filter((a) => !userId || a.user_id === userId);
  }

  async createUser(input: UserInput, actor: Actor) {
    return this.mutate(async (db) => {
      const username = input.username.trim().toLowerCase();
      if (!USERNAME_RE.test(username)) throw new StoreError("Login formati noto‘g‘ri");
      if (db.profiles.some((p) => p.username === username))
        throw new StoreError(`“${username}” logini band`, "CONFLICT");
      if (input.email && db.profiles.some((p) => p.email?.toLowerCase() === input.email!.toLowerCase()))
        throw new StoreError("Bu email boshqa hisobga biriktirilgan", "CONFLICT");
      const tempPassword = generateTemporaryPassword();
      const profile: Profile = {
        id: randomUUID(),
        ...input,
        username,
        organization_id: db.organization.id,
        status: "active",
        must_change_password: true,
        failed_attempts: 0,
        locked_until: null,
        last_login_at: null,
        preferred_locale: "uz",
        is_demo: true,
        created_at: now(),
        updated_at: now(),
      };
      db.profiles.push(profile);
      db.password_hashes[profile.id] = await hashPassword(tempPassword);
      this.logEntry(db, actor, "user.create", "profile", profile.id, { username });
      return { profile, tempPassword };
    });
  }

  async updateUser(id: string, input: Omit<UserInput, "username">, actor: Actor) {
    return this.mutate((db) => {
      const p = db.profiles.find((x) => x.id === id);
      if (!p) throw new StoreError("Foydalanuvchi topilmadi", "NOT_FOUND");
      if (input.email && db.profiles.some((x) => x.id !== id && x.email?.toLowerCase() === input.email!.toLowerCase()))
        throw new StoreError("Bu email boshqa hisobga biriktirilgan", "CONFLICT");
      Object.assign(p, input, { updated_at: now() });
      this.logEntry(db, actor, "user.update", "profile", id);
      return p;
    });
  }

  async setUserStatus(id: string, status: AccountStatus, actor: Actor) {
    await this.mutate((db) => {
      const p = db.profiles.find((x) => x.id === id);
      if (!p) throw new StoreError("Foydalanuvchi topilmadi", "NOT_FOUND");
      if (id === actor.id && status !== "active") throw new StoreError("O‘z hisobingizni o‘chira olmaysiz", "FORBIDDEN");
      p.status = status;
      p.updated_at = now();
      if (status !== "active") this.revokeAll(db, id);
      this.logEntry(db, actor, `user.status.${status}`, "profile", id);
    });
  }

  async unlockUser(id: string, actor: Actor) {
    await this.mutate((db) => {
      const p = db.profiles.find((x) => x.id === id);
      if (!p) throw new StoreError("Foydalanuvchi topilmadi", "NOT_FOUND");
      p.failed_attempts = 0;
      p.locked_until = null;
      this.logEntry(db, actor, "user.unlock", "profile", id);
    });
  }

  async resetPassword(id: string, actor: Actor) {
    return this.mutate(async (db) => {
      const p = db.profiles.find((x) => x.id === id);
      if (!p) throw new StoreError("Foydalanuvchi topilmadi", "NOT_FOUND");
      const temp = generateTemporaryPassword();
      db.password_hashes[id] = await hashPassword(temp);
      p.must_change_password = true;
      p.failed_attempts = 0;
      p.locked_until = null;
      this.revokeAll(db, id);
      this.logEntry(db, actor, "user.password.reset", "profile", id); // parol logga yozilmaydi
      return temp;
    });
  }

  async forcePasswordChange(id: string, actor: Actor) {
    await this.mutate((db) => {
      const p = db.profiles.find((x) => x.id === id);
      if (!p) throw new StoreError("Foydalanuvchi topilmadi", "NOT_FOUND");
      p.must_change_password = true;
      this.logEntry(db, actor, "user.password.force_change", "profile", id);
    });
  }

  async addAssignment(userId: string, role: Role, councilId: string | null, actor: Actor) {
    return this.mutate((db) => {
      const scopeError = validateAssignmentScope(role, councilId);
      if (scopeError) throw new StoreError(scopeError);
      if (!db.profiles.some((p) => p.id === userId)) throw new StoreError("Foydalanuvchi topilmadi", "NOT_FOUND");
      if (councilId && !db.councils.some((c) => c.id === councilId)) throw new StoreError("Kengash topilmadi", "NOT_FOUND");
      if (db.assignments.some((a) => a.user_id === userId && a.role === role && a.council_id === councilId && a.is_active))
        throw new StoreError("Bu rol allaqachon biriktirilgan", "CONFLICT");
      const a: RoleAssignment = { id: randomUUID(), user_id: userId, role, council_id: councilId, is_active: true, created_at: now() };
      db.assignments.push(a);
      this.logEntry(db, actor, "role.assign", "user_role_assignment", a.id, { user_id: userId, role }, councilId);
      return a;
    });
  }

  async removeAssignment(assignmentId: string, actor: Actor) {
    await this.mutate((db) => {
      const a = db.assignments.find((x) => x.id === assignmentId);
      if (!a) throw new StoreError("Rol topilmadi", "NOT_FOUND");
      if (a.role === "SUPER_ADMIN") {
        const others = db.assignments.filter((x) => x.role === "SUPER_ADMIN" && x.is_active && x.id !== a.id);
        if (!others.length) throw new StoreError("Oxirgi Super Admin rolini olib tashlab bo‘lmaydi", "FORBIDDEN");
      }
      a.is_active = false;
      this.logEntry(db, actor, "role.revoke", "user_role_assignment", a.id, { user_id: a.user_id, role: a.role }, a.council_id);
    });
  }

  // ---------------- Sessiyalar (demo auth) ----------------
  private revokeAll(db: DemoDb, userId: string) {
    for (const s of db.sessions) if (s.user_id === userId && !s.revoked_at) s.revoked_at = now();
  }

  async listSessions(userId: string) {
    return (await this.load()).sessions.filter((s) => s.user_id === userId).slice(-20).reverse();
  }

  async revokeSessions(userId: string, actor: Actor) {
    await this.mutate((db) => {
      this.revokeAll(db, userId);
      this.logEntry(db, actor, "session.revoke_all", "profile", userId);
    });
  }

  async createSession(userId: string, meta: { ip: string | null; user_agent: string | null }) {
    return this.mutate((db) => {
      const s: SessionRecord = { id: randomUUID(), user_id: userId, created_at: now(), last_seen_at: now(), revoked_at: null, ...meta };
      db.sessions.push(s);
      if (db.sessions.length > 2000) db.sessions.splice(0, db.sessions.length - 2000);
      return s;
    });
  }

  async getSession(id: string) {
    return (await this.load()).sessions.find((s) => s.id === id) ?? null;
  }

  async revokeSession(id: string) {
    await this.mutate((db) => {
      const s = db.sessions.find((x) => x.id === id);
      if (s && !s.revoked_at) s.revoked_at = now();
    });
  }

  /** Login tekshiruvi + bloklash siyosati (5 xato urinish => 15 daqiqa) */
  async verifyCredentials(username: string, password: string, ip: string | null) {
    return this.mutate(async (db) => {
      const p = db.profiles.find((x) => x.username === username.trim().toLowerCase());
      const fail = (reason: string) => {
        this.logEntry(db, null, "auth.login.failed", "profile", p?.id ?? null, { username: username.slice(0, 64), reason }, null);
        return { ok: false as const, reason };
      };
      if (!p) {
        // Vaqt bo'yicha farqni kamaytirish uchun soxta xesh tekshiruvi
        await verifyPassword(password, "scrypt$AAAAAAAAAAAAAAAAAAAAAA==$" + "A".repeat(86) + "==");
        return fail("invalid");
      }
      if (p.locked_until && new Date(p.locked_until) > new Date()) return fail("locked");
      const hash = db.password_hashes[p.id];
      const ok = hash ? await verifyPassword(password, hash) : false;
      // Holat faqat to'g'ri paroldan keyin oshkor qilinadi (enumeration'ga qarshi)
      if (ok && p.status === "blocked") return fail("blocked");
      if (ok && p.status === "inactive") return fail("inactive");
      if (!ok) {
        p.failed_attempts += 1;
        if (p.failed_attempts >= 5) {
          p.locked_until = new Date(Date.now() + 15 * 60_000).toISOString();
          p.failed_attempts = 0;
        }
        return fail("invalid");
      }
      p.failed_attempts = 0;
      p.locked_until = null;
      p.last_login_at = now();
      this.logEntry(db, { id: p.id, username: p.username, ip }, "auth.login.success", "profile", p.id);
      return { ok: true as const, profile: p };
    });
  }

  async changeOwnPassword(userId: string, current: string, next: string) {
    return this.mutate(async (db) => {
      const p = db.profiles.find((x) => x.id === userId);
      if (!p) throw new StoreError("Foydalanuvchi topilmadi", "NOT_FOUND");
      if (!(await verifyPassword(current, db.password_hashes[userId] ?? ""))) throw new StoreError("Joriy parol noto‘g‘ri");
      if (current === next) throw new StoreError("Yangi parol avvalgisidan farq qilishi kerak");
      db.password_hashes[userId] = await hashPassword(next);
      p.must_change_password = false;
      p.updated_at = now();
      this.logEntry(db, { id: p.id, username: p.username }, "auth.password.changed", "profile", p.id);
    });
  }

  // ---------------- Talabgorlar va workflow ----------------
  /** Saqlangan yozuvdan ko'rsatiladigan holat (OVERDUE deadline bo'yicha hisoblanadi) */
  private view(a: ApplicantDetail, today = todayIso()): ApplicantDetail {
    const stages = a.stages.map((s) => ({ ...s, status: effectiveStatus(s, today) }));
    const cur = stages.find((s) => s.stage_code === a.current_stage_code);
    return { ...a, stages, current_stage_status: cur?.status ?? a.current_stage_status, current_stage_deadline: cur?.deadline ?? null };
  }

  async listApplicants(filter: ApplicantFilter) {
    const db = await this.load();
    const q = filter.q?.trim().toLowerCase();
    const today = todayIso();
    return db.applicants
      .filter((a) => !a.archived)
      .map((a) => this.view(a, today))
      .filter((a) => {
        if (filter.councilIds !== null && !filter.councilIds.includes(a.council_id)) return false;
        if (filter.councilId && a.council_id !== filter.councilId) return false;
        if (filter.degree && a.degree_type !== filter.degree) return false;
        if (filter.status && a.current_stage_status !== filter.status) return false;
        if (filter.phase && !applicantBuckets(a, db.workflow_stages).has(filter.phase)) return false;
        if (q && !a.full_name.toLowerCase().includes(q) && !a.dissertation_title.toLowerCase().includes(q)) return false;
        return true;
      });
  }

  async listWorkflowStages() {
    return sortedStages((await this.load()).workflow_stages);
  }

  async listStageRequirements() {
    return [...(await this.load()).stage_requirements];
  }

  async getApplicant(id: string) {
    const a = (await this.load()).applicants.find((x) => x.id === id);
    return a ? this.view(a) : null;
  }

  private assertSpecialtyInCouncil(db: DemoDb, councilId: string, specialtyId: string, degree: "PHD" | "DSC") {
    const council = db.councils.find((c) => c.id === councilId);
    if (!council || council.status !== "active") throw new StoreError("Ilmiy kengash topilmadi yoki arxivlangan", "NOT_FOUND");
    const cs = council.specialties.find((x) => x.specialty_id === specialtyId);
    if (!cs) throw new StoreError("Tanlangan ixtisoslik bu kengashga biriktirilmagan");
    if ((degree === "PHD" && !cs.degree_phd) || (degree === "DSC" && !cs.degree_dsc))
      throw new StoreError(`Kengash bu ixtisoslik bo‘yicha ${degree === "PHD" ? "PhD" : "DSc"} darajasini bermaydi`);
    return council;
  }

  async createApplicant(input: ApplicantInput & { profile_id: string | null }, actor: Actor) {
    return this.mutate((db) => {
      const council = this.assertSpecialtyInCouncil(db, input.council_id, input.specialty_id, input.degree_type);
      if (input.profile_id && db.applicants.some((a) => a.profile_id === input.profile_id && !a.archived))
        throw new StoreError("Bu hisob boshqa talabgorga biriktirilgan", "CONFLICT");
      const today = todayIso();
      const defs = sortedStages(db.workflow_stages);
      const ts = now();
      const a: ApplicantDetail = {
        id: randomUUID(),
        profile_id: input.profile_id,
        full_name: input.full_name,
        degree_type: input.degree_type,
        council_id: council.id,
        specialty_id: input.specialty_id,
        dissertation_title: input.dissertation_title,
        supervisor_name: input.supervisor_name,
        current_stage_code: defs[0].code,
        current_stage_status: "IN_PROGRESS",
        defense_date: null,
        oak_approved: false,
        is_demo: true,
        created_at: ts,
        updated_at: ts,
        birth_date: input.birth_date,
        performing_organization: input.performing_organization,
        template_version: 1,
        stages: initialStageStates(defs, today),
        checks: [],
        transitions: [],
        archived: false,
      };
      a.transitions.unshift({ id: randomUUID(), from_stage_code: null, to_stage_code: defs[0].code, from_status: null, to_status: "IN_PROGRESS", is_exception: false, reason: null, created_by: actor.id, created_by_name: this.nameOf(db, actor.id), created_at: ts });
      db.applicants.push(a);
      this.logEntry(db, actor, "applicant.create", "applicant", a.id, { degree: a.degree_type }, council.id);
      return this.view(a, today);
    });
  }

  async updateApplicant(id: string, input: Omit<ApplicantInput, "council_id">, actor: Actor) {
    await this.mutate((db) => {
      const a = this.applicantOrThrow(db, id);
      this.assertSpecialtyInCouncil(db, a.council_id, input.specialty_id, input.degree_type);
      Object.assign(a, input, { updated_at: now() });
      this.logEntry(db, actor, "applicant.update", "applicant", a.id, {}, a.council_id);
    });
  }

  private applicantOrThrow(db: DemoDb, id: string) {
    const a = db.applicants.find((x) => x.id === id && !x.archived);
    if (!a) throw new StoreError("Talabgor topilmadi", "NOT_FOUND");
    return a;
  }

  private nameOf(db: DemoDb, userId: string) {
    return db.profiles.find((p) => p.id === userId)?.full_name ?? null;
  }

  /** Engine xatolarini StoreError'ga aylantirish (action'lar bir xil ishlaydi) */
  private plan<T>(fn: () => T): T {
    try {
      return fn();
    } catch (e) {
      if (e instanceof WorkflowError) throw new StoreError(e.message, "VALIDATION");
      throw e;
    }
  }

  private recordTransition(db: DemoDb, a: ApplicantDetail, t: Omit<StageTransition, "id" | "created_by" | "created_by_name" | "created_at">, actor: Actor) {
    a.transitions.unshift({ ...t, id: randomUUID(), created_by: actor.id, created_by_name: this.nameOf(db, actor.id), created_at: now() });
    // Talabgorga in-app bildirishnoma (o'zi bajarmagan bo'lsa)
    if (a.profile_id && a.profile_id !== actor.id) {
      const stage = db.workflow_stages.find((s) => s.code === t.to_stage_code);
      db.notifications.push({
        id: randomUUID(),
        user_id: a.profile_id,
        type: "workflow.transition",
        title: t.to_status === "REVISION_REQUIRED" ? "Qayta ishlash talab etiladi" : "Jarayon bosqichi yangilandi",
        body: `${stage?.name ?? t.to_stage_code}${t.reason ? ` — ${t.reason}` : ""}`,
        link: "/dashboard",
        read_at: null,
        created_at: now(),
      });
    }
  }

  private applyPlan(db: DemoDb, a: ApplicantDetail, p: TransitionPlan, actor: Actor) {
    a.stages = p.stages;
    a.current_stage_code = p.current_stage_code;
    a.current_stage_status = p.stages.find((s) => s.stage_code === p.current_stage_code)!.status;
    a.updated_at = now();
    this.recordTransition(db, a, p.transition, actor);
  }

  async setRequirementCheck(applicantId: string, code: string, status: RequirementStatus, comment: string | null, actor: Actor) {
    await this.mutate((db) => {
      const a = this.applicantOrThrow(db, applicantId);
      const r = this.plan(() => planRequirementCheck(a, db.workflow_stages, db.stage_requirements, { code, status, comment, actorId: actor.id, nowIso: now(), today: todayIso() }));
      a.checks = r.checks;
      a.stages = r.stages;
      a.current_stage_status = r.stages.find((s) => s.stage_code === a.current_stage_code)!.status;
      a.oak_approved = r.oak_approved;
      a.updated_at = now();
      if (r.transition) this.recordTransition(db, a, r.transition, actor);
      this.logEntry(db, actor, "workflow.check", "applicant", a.id, { requirement: code, status }, a.council_id);
    });
  }

  async updateCurrentStage(applicantId: string, patch: StagePatch, actor: Actor) {
    await this.mutate((db) => {
      const a = this.applicantOrThrow(db, applicantId);
      if (patch.responsible_id && !db.assignments.some((x) => x.user_id === patch.responsible_id && x.council_id === a.council_id && x.is_active))
        throw new StoreError("Mas’ul shaxs shu kengashga biriktirilmagan");
      const r = this.plan(() => planStageUpdate(a, patch, todayIso()));
      a.stages = r.stages;
      a.current_stage_status = patch.status;
      a.updated_at = now();
      if (r.transition) this.recordTransition(db, a, r.transition, actor);
      this.logEntry(db, actor, "workflow.stage_update", "applicant", a.id, { stage: a.current_stage_code, status: patch.status, deadline: patch.deadline }, a.council_id);
    });
  }

  async advanceStage(applicantId: string, opts: { exception: boolean; reason: string | null }, actor: Actor) {
    await this.mutate((db) => {
      const a = this.applicantOrThrow(db, applicantId);
      const p = this.plan(() => planAdvance(a, db.workflow_stages, db.stage_requirements, { ...opts, today: todayIso() }));
      this.applyPlan(db, a, p, actor);
      this.logEntry(db, actor, opts.exception ? "workflow.advance_exception" : "workflow.advance", "applicant", a.id, { from: p.transition.from_stage_code, to: p.transition.to_stage_code, reason: p.transition.reason }, a.council_id);
    });
  }

  async returnStage(applicantId: string, opts: { toStageCode: string; reason: string }, actor: Actor) {
    await this.mutate((db) => {
      const a = this.applicantOrThrow(db, applicantId);
      const p = this.plan(() => planReturn(a, db.workflow_stages, { ...opts, today: todayIso() }));
      this.applyPlan(db, a, p, actor);
      this.logEntry(db, actor, "workflow.return", "applicant", a.id, { from: p.transition.from_stage_code, to: p.transition.to_stage_code, reason: p.transition.reason }, a.council_id);
    });
  }

  // ---------------- Audit / bildirishnomalar ----------------
  async audit(entry: Omit<AuditLog, "id" | "created_at">) {
    await this.mutate((db) => {
      db.audit_logs.unshift({ ...entry, id: randomUUID(), created_at: now() });
    });
  }

  async listAuditLogs({ limit = 200, councilIds, action }: { limit?: number; councilIds: string[] | null; action?: string }) {
    const db = await this.load();
    return db.audit_logs
      .filter((l) => councilIds === null || (l.council_id && councilIds.includes(l.council_id)))
      .filter((l) => !action || l.action.startsWith(action))
      .slice(0, limit);
  }

  async listNotifications(userId: string) {
    return (await this.load()).notifications
      .filter((n) => n.user_id === userId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  async markNotificationsRead(userId: string, ids: string[] | "all") {
    await this.mutate((db) => {
      for (const n of db.notifications)
        if (n.user_id === userId && !n.read_at && (ids === "all" || ids.includes(n.id))) n.read_at = now();
    });
  }
}
