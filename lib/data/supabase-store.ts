import "server-only";
// PRODUCTION ombori: Supabase PostgreSQL + RLS.
// O'qish/yozish foydalanuvchi JWT'si bilan (RLS tekshiradi). Auth admin amallari
// (hisob yaratish, parol tiklash) va audit yozuvi service role orqali — faqat
// server action'da requirePermission'dan keyin chaqiriladi.
import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  Applicant,
  ApplicantDetail,
  ApplicantStageState,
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
  RequirementCheck,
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
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { generateTemporaryPassword } from "@/lib/security/password";
import { USERNAME_RE } from "@/lib/security/username";
import { validateAssignmentScope } from "@/lib/auth/permissions";
import { applicantBuckets } from "@/features/applicants/phase";

type Row = Record<string, unknown>;

/** SQL funksiyalaridagi "WF_KOD: matn" xatolaridan foydalanuvchiga ko'rinadigan matn */
function wfMessage(message: string): string | null {
  const m = message.match(/^WF_[A-Z_]+(?::\s*(.*))?$/);
  if (!m) return null;
  return m[1] ? m[1].charAt(0).toUpperCase() + m[1].slice(1) : "Workflow qoidasi buzildi";
}

function check<T>(res: { data: T | null; error: { message: string; code?: string } | null }): T {
  if (res.error) {
    const wf = wfMessage(res.error.message);
    if (wf) throw new StoreError(wf, res.error.code === "P0002" ? "NOT_FOUND" : "VALIDATION");
    if (res.error.code === "23505") throw new StoreError("Bunday yozuv allaqachon mavjud", "CONFLICT");
    if (res.error.code === "42501") throw new StoreError("Ruxsat yo‘q", "FORBIDDEN");
    throw new StoreError(res.error.message);
  }
  return res.data as T;
}

const COUNCIL_SELECT =
  "*, council_specialties(specialty_id, kind, degree_phd, degree_dsc, deleted_at)";

function mapCouncil(r: Row): Council {
  const cs = ((r.council_specialties as Row[]) ?? []).filter((x) => !x.deleted_at);
  return {
    ...(r as unknown as Council),
    status: r.archived_at ? "archived" : "active",
    specialties: cs.map((x) => ({
      specialty_id: x.specialty_id as string,
      kind: x.kind as CouncilSpecialty["kind"],
      degree_phd: x.degree_phd as boolean,
      degree_dsc: x.degree_dsc as boolean,
    })),
  };
}

export class SupabaseStore implements DataStore {
  readonly mode = "supabase" as const;
  private _db: SupabaseClient | null = null;

  private async db() {
    return (this._db ??= await createSupabaseServerClient());
  }
  private admin() {
    return createSupabaseAdminClient();
  }

  private async log(actor: Actor | null, action: string, entity_type: string, entity_id: string | null, details: Row = {}, council_id: string | null = null) {
    await this.audit({ actor_id: actor?.id ?? null, actor_username: actor?.username ?? null, action, entity_type, entity_id, details, council_id, ip: actor?.ip ?? null });
  }

  async getOrganization(): Promise<Organization> {
    const db = await this.db();
    return check(await db.from("organizations").select("id, name, short_name").limit(1).single());
  }

  // ---------------- Kengashlar ----------------
  async listCouncils({ councilIds, includeArchived }: { councilIds: string[] | null; includeArchived?: boolean }) {
    const db = await this.db();
    let q = db.from("councils").select(COUNCIL_SELECT).is("deleted_at", null).order("number");
    if (!includeArchived) q = q.is("archived_at", null);
    if (councilIds !== null) q = q.in("id", councilIds.length ? councilIds : ["00000000-0000-0000-0000-000000000000"]);
    return check<Row[]>(await q).map(mapCouncil);
  }

  async getCouncil(id: string) {
    const db = await this.db();
    const r = check<Row | null>(await db.from("councils").select(COUNCIL_SELECT).eq("id", id).is("deleted_at", null).maybeSingle());
    return r ? mapCouncil(r) : null;
  }

  async createCouncil(input: CouncilInput, actor: Actor) {
    const db = await this.db();
    const org = await this.getOrganization();
    const r = check<Row>(await db.from("councils").insert({ ...input, organization_id: org.id, created_by: actor.id }).select(COUNCIL_SELECT).single());
    await this.log(actor, "council.create", "council", r.id as string, { code: input.code }, r.id as string);
    return mapCouncil(r);
  }

  async updateCouncil(id: string, input: CouncilInput, actor: Actor) {
    const db = await this.db();
    const r = check<Row>(await db.from("councils").update(input).eq("id", id).select(COUNCIL_SELECT).single());
    await this.log(actor, "council.update", "council", id, {}, id);
    return mapCouncil(r);
  }

  async setCouncilStatus(id: string, status: RecordStatus, actor: Actor) {
    const db = await this.db();
    check(await db.from("councils").update({ archived_at: status === "archived" ? new Date().toISOString() : null }).eq("id", id));
    await this.log(actor, status === "archived" ? "council.archive" : "council.restore", "council", id, {}, id);
  }

  async setCouncilSpecialties(id: string, items: CouncilSpecialty[], actor: Actor) {
    const db = await this.db();
    // Atomar almashtirish DB funksiyasida (0008_functions.sql)
    check(await db.rpc("set_council_specialties", { p_council_id: id, p_items: items }));
    await this.log(actor, "council.specialties.set", "council", id, { count: items.length }, id);
  }

  // ---------------- Ixtisosliklar ----------------
  async listSpecialties(opts?: { includeArchived?: boolean }) {
    const db = await this.db();
    let q = db.from("specialties").select("*").is("deleted_at", null).order("code");
    if (!opts?.includeArchived) q = q.is("archived_at", null);
    return check<Row[]>(await q).map((r) => ({ ...(r as unknown as Specialty), status: r.archived_at ? "archived" : "active" }) as Specialty);
  }

  async createSpecialty(input: SpecialtyInput, actor: Actor) {
    const db = await this.db();
    const r = check<Row>(await db.from("specialties").insert({ ...input, created_by: actor.id }).select("*").single());
    await this.log(actor, "specialty.create", "specialty", r.id as string, { code: input.code });
    return { ...(r as unknown as Specialty), status: "active" } as Specialty;
  }

  async updateSpecialty(id: string, input: SpecialtyInput, actor: Actor) {
    const db = await this.db();
    const r = check<Row>(await db.from("specialties").update(input).eq("id", id).select("*").single());
    await this.log(actor, "specialty.update", "specialty", id, { code: input.code });
    return { ...(r as unknown as Specialty), status: r.archived_at ? "archived" : "active" } as Specialty;
  }

  async setSpecialtyStatus(id: string, status: RecordStatus, actor: Actor) {
    const db = await this.db();
    if (status === "archived") {
      const used = check<Row[]>(await db.from("council_specialties").select("council_id").eq("specialty_id", id).is("deleted_at", null).limit(1));
      if (used.length) throw new StoreError("Ixtisoslik faol kengashga biriktirilgan. Avval kengashdan ajrating.", "CONFLICT");
    }
    check(await db.from("specialties").update({ archived_at: status === "archived" ? new Date().toISOString() : null }).eq("id", id));
    await this.log(actor, `specialty.${status === "archived" ? "archive" : "restore"}`, "specialty", id);
  }

  // ---------------- Foydalanuvchilar ----------------
  async listUsers() {
    const db = await this.db();
    return check<Profile[]>(await db.from("profiles").select("*").is("deleted_at", null).order("username"));
  }

  async getUser(id: string) {
    const db = await this.db();
    return check<Profile | null>(await db.from("profiles").select("*").eq("id", id).maybeSingle());
  }

  async listAssignments(userId?: string) {
    const db = await this.db();
    let q = db.from("user_role_assignments").select("id, user_id, role, council_id, is_active, created_at");
    if (userId) q = q.eq("user_id", userId);
    return check<RoleAssignment[]>(await q);
  }

  async createUser(input: UserInput, actor: Actor) {
    const username = input.username.trim().toLowerCase();
    if (!USERNAME_RE.test(username)) throw new StoreError("Login formati noto‘g‘ri");
    const admin = this.admin();
    const exists = check<Row[]>(await admin.from("profiles").select("id").eq("username", username).limit(1));
    if (exists.length) throw new StoreError(`“${username}” logini band`, "CONFLICT");
    const tempPassword = generateTemporaryPassword();
    const email = input.email ?? `${username}@${process.env.AUTH_INTERNAL_EMAIL_DOMAIN ?? "users.ilmiykengash.internal"}`;
    const { data, error } = await admin.auth.admin.createUser({ email, password: tempPassword, email_confirm: true, user_metadata: { username } });
    if (error || !data.user) throw new StoreError(error?.message ?? "Hisob yaratilmadi");
    const org = await this.getOrganization();
    const profileRes = await admin
      .from("profiles")
      .insert({ id: data.user.id, ...input, username, auth_email: email, organization_id: org.id, must_change_password: true, created_by: actor.id })
      .select("*")
      .single();
    if (profileRes.error) {
      await admin.auth.admin.deleteUser(data.user.id); // kompensatsiya
      check(profileRes);
    }
    await this.log(actor, "user.create", "profile", data.user.id, { username });
    return { profile: profileRes.data as Profile, tempPassword };
  }

  async updateUser(id: string, input: Omit<UserInput, "username">, actor: Actor) {
    const db = await this.db();
    const r = check<Profile>(await db.from("profiles").update(input).eq("id", id).select("*").single());
    await this.log(actor, "user.update", "profile", id);
    return r;
  }

  async setUserStatus(id: string, status: AccountStatus, actor: Actor) {
    if (id === actor.id && status !== "active") throw new StoreError("O‘z hisobingizni o‘chira olmaysiz", "FORBIDDEN");
    const admin = this.admin();
    check(await admin.from("profiles").update({ status }).eq("id", id));
    await admin.auth.admin.updateUserById(id, { ban_duration: status === "active" ? "none" : "876000h" });
    if (status !== "active") await admin.rpc("admin_revoke_user_sessions", { p_user_id: id });
    await this.log(actor, `user.status.${status}`, "profile", id);
  }

  async unlockUser(id: string, actor: Actor) {
    check(await this.admin().from("profiles").update({ failed_attempts: 0, locked_until: null }).eq("id", id));
    await this.log(actor, "user.unlock", "profile", id);
  }

  async resetPassword(id: string, actor: Actor) {
    const admin = this.admin();
    const temp = generateTemporaryPassword();
    const { error } = await admin.auth.admin.updateUserById(id, { password: temp });
    if (error) throw new StoreError(error.message);
    check(await admin.from("profiles").update({ must_change_password: true, failed_attempts: 0, locked_until: null }).eq("id", id));
    await admin.rpc("admin_revoke_user_sessions", { p_user_id: id });
    await this.log(actor, "user.password.reset", "profile", id);
    return temp;
  }

  async forcePasswordChange(id: string, actor: Actor) {
    check(await this.admin().from("profiles").update({ must_change_password: true }).eq("id", id));
    await this.log(actor, "user.password.force_change", "profile", id);
  }

  async addAssignment(userId: string, role: Role, councilId: string | null, actor: Actor) {
    const scopeError = validateAssignmentScope(role, councilId);
    if (scopeError) throw new StoreError(scopeError);
    const db = await this.db();
    const r = check<RoleAssignment>(
      await db.from("user_role_assignments").insert({ user_id: userId, role, council_id: councilId, created_by: actor.id }).select("id, user_id, role, council_id, is_active, created_at").single(),
    );
    await this.log(actor, "role.assign", "user_role_assignment", r.id, { user_id: userId, role }, councilId);
    return r;
  }

  async removeAssignment(assignmentId: string, actor: Actor) {
    const db = await this.db();
    // Oxirgi SUPER_ADMIN himoyasi DB trigger'ida (0008_functions.sql)
    const r = check<RoleAssignment>(await db.from("user_role_assignments").update({ is_active: false }).eq("id", assignmentId).select("*").single());
    await this.log(actor, "role.revoke", "user_role_assignment", assignmentId, { user_id: r.user_id, role: r.role }, r.council_id);
  }

  async listSessions(userId: string): Promise<SessionRecord[]> {
    const rows = check<Row[]>(await this.admin().rpc("admin_list_user_sessions", { p_user_id: userId }));
    return rows.map((r) => ({
      id: r.id as string,
      user_id: userId,
      created_at: r.created_at as string,
      last_seen_at: (r.updated_at as string) ?? (r.created_at as string),
      user_agent: (r.user_agent as string) ?? null,
      ip: (r.ip as string) ?? null,
      revoked_at: null,
    }));
  }

  async revokeSessions(userId: string, actor: Actor) {
    check(await this.admin().rpc("admin_revoke_user_sessions", { p_user_id: userId }));
    await this.log(actor, "session.revoke_all", "profile", userId);
  }

  // ---------------- Talabgorlar va workflow ----------------
  async listApplicants(filter: ApplicantFilter) {
    const db = await this.db();
    let q = db.from("v_applicant_overview").select("*");
    if (filter.councilIds !== null) q = q.in("council_id", filter.councilIds.length ? filter.councilIds : ["00000000-0000-0000-0000-000000000000"]);
    if (filter.councilId) q = q.eq("council_id", filter.councilId);
    if (filter.degree) q = q.eq("degree_type", filter.degree);
    if (filter.status) q = q.eq("current_stage_status", filter.status);
    if (filter.q) q = q.or(`full_name.ilike.%${filter.q.replace(/[%,()]/g, "")}%,dissertation_title.ilike.%${filter.q.replace(/[%,()]/g, "")}%`);
    const rows = check<Applicant[]>(await q);
    if (!filter.phase) return rows;
    const stages = await this.listWorkflowStages();
    return rows.filter((a) => applicantBuckets(a, stages).has(filter.phase!));
  }

  async listWorkflowStages() {
    const db = await this.db();
    return check<WorkflowStageDef[]>(
      await db.from("v_default_workflow_stages").select("code, order:stage_order, name, phase, mandatory, default_duration_days").order("stage_order"),
    );
  }

  async listStageRequirements() {
    const db = await this.db();
    return check<StageRequirement[]>(await db.from("v_default_stage_requirements").select("code, stage_code, name, mandatory"));
  }

  async getApplicant(id: string): Promise<ApplicantDetail | null> {
    const db = await this.db();
    const row = check<Row | null>(await db.from("v_applicant_overview").select("*").eq("id", id).maybeSingle());
    if (!row) return null;
    const [stages, checks, transitions] = await Promise.all([
      db.from("v_applicant_stage_states").select("stage_code, status, responsible_id, started_at, deadline, completed_at, comment").eq("applicant_id", id).order("stage_order"),
      db.from("v_applicant_requirement_checks").select("requirement_code, status, comment, checked_by, checked_at").eq("applicant_id", id),
      db.from("v_applicant_transitions").select("id, from_stage_code, to_stage_code, from_status, to_status, is_exception, reason, created_by, created_by_name, created_at").eq("applicant_id", id).order("created_at", { ascending: false }),
    ]);
    return {
      ...(row as unknown as Applicant),
      birth_date: (row.birth_date as string | null) ?? null,
      performing_organization: (row.performing_organization as string | null) ?? null,
      template_version: (row.template_version as number | null) ?? 1,
      stages: check<ApplicantStageState[]>(stages),
      checks: check<RequirementCheck[]>(checks),
      transitions: check<StageTransition[]>(transitions),
      archived: false,
    };
  }

  async createApplicant(input: ApplicantInput & { profile_id: string | null }, actor: Actor) {
    const db = await this.db();
    const id = check<string>(
      await db.rpc("wf_register_applicant", {
        p_council: input.council_id, p_full_name: input.full_name, p_birth_date: input.birth_date, p_degree: input.degree_type,
        p_specialty: input.specialty_id, p_title: input.dissertation_title, p_supervisor_name: input.supervisor_name,
        p_performing_org: input.performing_organization, p_profile: input.profile_id,
      }),
    );
    await this.log(actor, "applicant.create", "applicant", id, { degree: input.degree_type }, input.council_id);
    const detail = await this.getApplicant(id);
    if (!detail) throw new StoreError("Talabgor yaratildi, lekin o‘qib bo‘lmadi", "NOT_FOUND");
    return detail;
  }

  async updateApplicant(id: string, input: Omit<ApplicantInput, "council_id">, actor: Actor) {
    const db = await this.db();
    check(await db.rpc("wf_update_applicant", {
      p_applicant: id, p_full_name: input.full_name, p_birth_date: input.birth_date, p_degree: input.degree_type, p_specialty: input.specialty_id,
      p_title: input.dissertation_title, p_supervisor_name: input.supervisor_name, p_performing_org: input.performing_organization,
    }));
    await this.log(actor, "applicant.update", "applicant", id, {}, await this.councilOfApplicant(id));
  }

  private async councilOfApplicant(id: string) {
    const db = await this.db();
    const r = await db.from("applicants").select("council_id").eq("id", id).maybeSingle();
    return (r.data?.council_id as string | undefined) ?? null;
  }

  async setRequirementCheck(applicantId: string, code: string, status: RequirementStatus, comment: string | null, actor: Actor) {
    const db = await this.db();
    check(await db.rpc("wf_set_check", { p_applicant: applicantId, p_code: code, p_status: status, p_comment: comment }));
    await this.log(actor, "workflow.check", "applicant", applicantId, { requirement: code, status }, await this.councilOfApplicant(applicantId));
  }

  async updateCurrentStage(applicantId: string, patch: StagePatch, actor: Actor) {
    const db = await this.db();
    check(await db.rpc("wf_update_stage", { p_applicant: applicantId, p_status: patch.status, p_deadline: patch.deadline, p_responsible: patch.responsible_id, p_comment: patch.comment }));
    await this.log(actor, "workflow.stage_update", "applicant", applicantId, { status: patch.status, deadline: patch.deadline }, await this.councilOfApplicant(applicantId));
  }

  async advanceStage(applicantId: string, opts: { exception: boolean; reason: string | null }, actor: Actor) {
    const db = await this.db();
    check(await db.rpc("wf_advance", { p_applicant: applicantId, p_exception: opts.exception, p_reason: opts.reason }));
    await this.log(actor, opts.exception ? "workflow.advance_exception" : "workflow.advance", "applicant", applicantId, { reason: opts.reason }, await this.councilOfApplicant(applicantId));
  }

  async returnStage(applicantId: string, opts: { toStageCode: string; reason: string }, actor: Actor) {
    const db = await this.db();
    check(await db.rpc("wf_return", { p_applicant: applicantId, p_to_stage: opts.toStageCode, p_reason: opts.reason }));
    await this.log(actor, "workflow.return", "applicant", applicantId, { to: opts.toStageCode, reason: opts.reason }, await this.councilOfApplicant(applicantId));
  }

  // ---------------- Audit / bildirishnomalar ----------------
  async audit(entry: Omit<AuditLog, "id" | "created_at">) {
    // Audit faqat service role orqali yoziladi (RLS: authenticated insert taqiqlangan)
    const { error } = await this.admin().from("audit_logs").insert(entry);
    if (error) console.error("[audit] yozib bo‘lmadi:", error.message);
  }

  async listAuditLogs({ limit = 200, councilIds, action }: { limit?: number; councilIds: string[] | null; action?: string }) {
    const db = await this.db();
    let q = db.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(limit);
    if (councilIds !== null) q = q.in("council_id", councilIds.length ? councilIds : ["00000000-0000-0000-0000-000000000000"]);
    if (action) q = q.like("action", `${action.replace(/[%_]/g, "")}%`);
    return check<AuditLog[]>(await q);
  }

  async listNotifications(userId: string) {
    const db = await this.db();
    return check<Notification[]>(await db.from("notifications").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(50));
  }

  async markNotificationsRead(userId: string, ids: string[] | "all") {
    const db = await this.db();
    let q = db.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", userId).is("read_at", null);
    if (ids !== "all") q = q.in("id", ids);
    check(await q);
  }
}
