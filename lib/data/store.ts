// Ma'lumotlar qatlami interfeysi (Clean Architecture: UI/feature -> DataStore).
// Ikki implementatsiya: SupabaseStore (production, RLS) va DemoStore (lokal demo).
import type {
  Applicant,
  ApplicantDetail,
  ApplicantPhase,
  AuditLog,
  AccountStatus,
  Council,
  CouncilSpecialty,
  DegreeType,
  Notification,
  Organization,
  Profile,
  RecordStatus,
  Role,
  RoleAssignment,
  RequirementStatus,
  Specialty,
  StageRequirement,
  WorkflowStageDef,
  WorkflowStatus,
} from "@/types/domain";

export interface Actor {
  id: string;
  username: string;
  ip?: string | null;
}

export interface CouncilInput {
  number: number;
  code: string;
  name: string;
  oak_decision_number: string | null;
  oak_decision_date: string | null;
  term_start: string | null;
  term_end: string | null;
  chair_id: string | null;
  deputy_chair_id: string | null;
  secretary_id: string | null;
  is_one_time: boolean;
  degree_phd: boolean;
  degree_dsc: boolean;
  config_verified: boolean;
}

export interface SpecialtyInput {
  code: string;
  name: string;
}

export interface UserInput {
  username: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  academic_degree: string | null;
  academic_title: string | null;
  position: string | null;
}

export interface ApplicantInput {
  council_id: string;
  full_name: string;
  birth_date: string | null;
  degree_type: DegreeType;
  specialty_id: string;
  dissertation_title: string;
  supervisor_name: string | null;
  performing_organization: string | null;
}

export interface StagePatch {
  status: WorkflowStatus;
  deadline: string | null;
  responsible_id: string | null;
  comment: string | null;
}

export interface ApplicantFilter {
  /** null = barcha kengashlar (global rol). [] = hech narsa. */
  councilIds: string[] | null;
  councilId?: string;
  degree?: DegreeType;
  phase?: ApplicantPhase | "ready" | "defended" | "awaiting_oak" | "approved";
  status?: WorkflowStatus;
  q?: string;
}

export interface SessionRecord {
  id: string;
  user_id: string;
  created_at: string;
  last_seen_at: string;
  user_agent: string | null;
  ip: string | null;
  revoked_at: string | null;
}

export class StoreError extends Error {
  constructor(
    message: string,
    public code: "NOT_FOUND" | "CONFLICT" | "VALIDATION" | "FORBIDDEN" = "VALIDATION",
  ) {
    super(message);
  }
}

export interface DataStore {
  readonly mode: "demo" | "supabase";

  getOrganization(): Promise<Organization>;

  // Ilmiy kengashlar
  listCouncils(opts: { councilIds: string[] | null; includeArchived?: boolean }): Promise<Council[]>;
  getCouncil(id: string): Promise<Council | null>;
  createCouncil(input: CouncilInput, actor: Actor): Promise<Council>;
  updateCouncil(id: string, input: CouncilInput, actor: Actor): Promise<Council>;
  setCouncilStatus(id: string, status: RecordStatus, actor: Actor): Promise<void>;
  setCouncilSpecialties(id: string, items: CouncilSpecialty[], actor: Actor): Promise<void>;

  // Ixtisosliklar
  listSpecialties(opts?: { includeArchived?: boolean }): Promise<Specialty[]>;
  createSpecialty(input: SpecialtyInput, actor: Actor): Promise<Specialty>;
  updateSpecialty(id: string, input: SpecialtyInput, actor: Actor): Promise<Specialty>;
  setSpecialtyStatus(id: string, status: RecordStatus, actor: Actor): Promise<void>;

  // Foydalanuvchilar va rollar
  listUsers(): Promise<Profile[]>;
  getUser(id: string): Promise<Profile | null>;
  listAssignments(userId?: string): Promise<RoleAssignment[]>;
  createUser(input: UserInput, actor: Actor): Promise<{ profile: Profile; tempPassword: string }>;
  updateUser(id: string, input: Omit<UserInput, "username">, actor: Actor): Promise<Profile>;
  setUserStatus(id: string, status: AccountStatus, actor: Actor): Promise<void>;
  unlockUser(id: string, actor: Actor): Promise<void>;
  resetPassword(id: string, actor: Actor): Promise<string>;
  forcePasswordChange(id: string, actor: Actor): Promise<void>;
  addAssignment(userId: string, role: Role, councilId: string | null, actor: Actor): Promise<RoleAssignment>;
  removeAssignment(assignmentId: string, actor: Actor): Promise<void>;
  listSessions(userId: string): Promise<SessionRecord[]>;
  revokeSessions(userId: string, actor: Actor): Promise<void>;

  // Talabgorlar va workflow
  listApplicants(filter: ApplicantFilter): Promise<Applicant[]>;
  listWorkflowStages(): Promise<WorkflowStageDef[]>;
  listStageRequirements(): Promise<StageRequirement[]>;
  getApplicant(id: string): Promise<ApplicantDetail | null>;
  /** Talabgorni ro'yxatga olish: dissertatsiya + workflow (joriy shablon versiyasi) bir tranzaksiyada */
  createApplicant(input: ApplicantInput & { profile_id: string | null }, actor: Actor): Promise<ApplicantDetail>;
  updateApplicant(id: string, input: Omit<ApplicantInput, "council_id">, actor: Actor): Promise<void>;
  setRequirementCheck(applicantId: string, code: string, status: RequirementStatus, comment: string | null, actor: Actor): Promise<void>;
  updateCurrentStage(applicantId: string, patch: StagePatch, actor: Actor): Promise<void>;
  advanceStage(applicantId: string, opts: { exception: boolean; reason: string | null }, actor: Actor): Promise<void>;
  returnStage(applicantId: string, opts: { toStageCode: string; reason: string }, actor: Actor): Promise<void>;

  // Audit va bildirishnomalar
  audit(entry: Omit<AuditLog, "id" | "created_at">): Promise<void>;
  listAuditLogs(opts: { limit?: number; councilIds: string[] | null; action?: string }): Promise<AuditLog[]>;
  listNotifications(userId: string): Promise<Notification[]>;
  markNotificationsRead(userId: string, ids: string[] | "all"): Promise<void>;
}
