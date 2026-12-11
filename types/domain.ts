// Domen turlari. DB sxemasi (supabase/migrations) bilan mos keladi.

export const ROLES = [
  "SUPER_ADMIN",
  "UNIVERSITY_ADMIN",
  "COUNCIL_CHAIR",
  "DEPUTY_CHAIR",
  "SCIENTIFIC_SECRETARY",
  "COUNCIL_MEMBER",
  "SEMINAR_MEMBER",
  "SUPERVISOR",
  "REVIEWER",
  "APPLICANT",
] as const;
export type Role = (typeof ROLES)[number];

export const WORKFLOW_STATUSES = [
  "NOT_STARTED",
  "DRAFT",
  "SUBMITTED",
  "UNDER_REVIEW",
  "REVISION_REQUIRED",
  "RESUBMITTED",
  "APPROVED",
  "REJECTED",
  "SCHEDULED",
  "IN_PROGRESS",
  "COMPLETED",
  "OVERDUE",
  "ARCHIVED",
] as const;
export type WorkflowStatus = (typeof WORKFLOW_STATUSES)[number];

export type DegreeType = "PHD" | "DSC";
export type RecordStatus = "active" | "archived";
export type AccountStatus = "active" | "inactive" | "blocked";
export type SpecialtyKind = "permanent" | "one_time";

export interface Organization {
  id: string;
  name: string;
  short_name: string;
}

export interface Specialty {
  id: string;
  code: string;
  name: string;
  status: RecordStatus;
  created_at: string;
  updated_at: string;
}

export interface CouncilSpecialty {
  specialty_id: string;
  kind: SpecialtyKind;
  degree_phd: boolean;
  degree_dsc: boolean;
}

export interface Council {
  id: string;
  organization_id: string;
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
  status: RecordStatus;
  config_verified: boolean; // OAK qarori asosida admin tasdiqlaganmi
  is_demo: boolean;
  specialties: CouncilSpecialty[];
  created_at: string;
  updated_at: string;
  created_by: string | null;
}

export interface Profile {
  id: string;
  username: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  academic_degree: string | null;
  academic_title: string | null;
  position: string | null;
  organization_id: string;
  status: AccountStatus;
  must_change_password: boolean;
  failed_attempts: number;
  locked_until: string | null;
  last_login_at: string | null;
  preferred_locale: "uz" | "ru" | "en";
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface RoleAssignment {
  id: string;
  user_id: string;
  role: Role;
  council_id: string | null; // null = global (SUPER_ADMIN, UNIVERSITY_ADMIN)
  is_active: boolean;
  created_at: string;
}

export interface WorkflowStageDef {
  code: string;
  order: number;
  name: string;
  phase: ApplicantPhase;
  mandatory: boolean;
  /** Standart davomiylik (kun) — deadline avtomatik hisoblanadi */
  default_duration_days?: number | null;
}

/** Dashboard statistikasi uchun bosqichlar guruhlari */
export type ApplicantPhase =
  | "registration"
  | "expertise"
  | "seminar"
  | "preparation"
  | "defense"
  | "oak"
  | "archive";

export interface Applicant {
  id: string;
  profile_id: string | null;
  full_name: string;
  degree_type: DegreeType;
  council_id: string;
  specialty_id: string;
  dissertation_title: string;
  supervisor_name: string | null;
  current_stage_code: string;
  current_stage_status: WorkflowStatus;
  /** Joriy bosqich muddati (YYYY-MM-DD) */
  current_stage_deadline?: string | null;
  defense_date: string | null;
  oak_approved: boolean;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  actor_username: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  council_id: string | null;
  details: Record<string, unknown>;
  ip: string | null;
  created_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string;
  link: string | null;
  read_at: string | null;
  created_at: string;
}

// ---------------- Workflow (8-bosqich) ----------------

/** Bosqichdagi majburiy hujjat / tekshiruv bandi (DB: document_types + stage_requirements) */
export interface StageRequirement {
  code: string;
  stage_code: string;
  name: string;
  mandatory: boolean;
}

export type RequirementStatus = "pending" | "approved" | "returned";

export interface RequirementCheck {
  requirement_code: string;
  status: RequirementStatus;
  comment: string | null;
  checked_by: string | null;
  checked_at: string | null;
}

export interface ApplicantStageState {
  stage_code: string;
  status: WorkflowStatus;
  responsible_id: string | null;
  started_at: string | null;
  deadline: string | null; // YYYY-MM-DD
  completed_at: string | null;
  comment: string | null;
}

export interface StageTransition {
  id: string;
  from_stage_code: string | null;
  to_stage_code: string;
  from_status: WorkflowStatus | null;
  to_status: WorkflowStatus;
  is_exception: boolean;
  reason: string | null;
  created_by: string;
  created_by_name: string | null;
  created_at: string;
}

export interface ApplicantDetail extends Applicant {
  birth_date: string | null;
  performing_organization: string | null;
  template_version: number;
  stages: ApplicantStageState[];
  checks: RequirementCheck[];
  transitions: StageTransition[];
  archived: boolean;
}
