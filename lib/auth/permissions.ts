// RBAC: ruxsatlar matritsasi. Bu yagona manba — PERMISSIONS_MATRIX.md va
// DB'dagi role_permissions seed shu fayl bilan mos bo'lishi kerak.
// Frontend faqat UI'ni yashirish uchun ishlatadi; haqiqiy tekshiruv
// server action / route handler (requirePermission) va RLS darajasida.
import type { Role, RoleAssignment } from "@/types/domain";

export const PERMISSIONS = [
  "dashboard.view",
  "councils.view",
  "councils.manage",
  "specialties.view",
  "specialties.manage",
  "users.view",
  "users.manage",
  "roles.view",
  "applicants.view",
  "applicants.manage",
  "analytics.view",
  "audit.view",
  "integrations.view",
  "settings.manage",
  "workflow.manage",
  "templates.manage",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

/** Global rollar barcha kengashlarga taalluqli; qolganlari kengashga bog'langan. */
export const GLOBAL_ROLES: readonly Role[] = ["SUPER_ADMIN", "UNIVERSITY_ADMIN"];

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: "Super Admin",
  UNIVERSITY_ADMIN: "Rektor / Prorektor",
  COUNCIL_CHAIR: "Ilmiy kengash raisi",
  DEPUTY_CHAIR: "Rais o‘rinbosari",
  SCIENTIFIC_SECRETARY: "Ilmiy kotib",
  COUNCIL_MEMBER: "Ilmiy kengash a’zosi",
  SEMINAR_MEMBER: "Ilmiy seminar a’zosi",
  SUPERVISOR: "Ilmiy rahbar / maslahatchi",
  REVIEWER: "Opponent / taqrizchi",
  APPLICANT: "Talabgor (PhD/DSc)",
};

const ALL = [...PERMISSIONS];

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  SUPER_ADMIN: ALL,
  UNIVERSITY_ADMIN: [
    "dashboard.view",
    "councils.view",
    "specialties.view",
    "applicants.view",
    "analytics.view",
  ],
  COUNCIL_CHAIR: [
    "dashboard.view",
    "councils.view",
    "specialties.view",
    "applicants.view",
    "analytics.view",
    "audit.view",
  ],
  DEPUTY_CHAIR: ["dashboard.view", "councils.view", "specialties.view", "applicants.view"],
  SCIENTIFIC_SECRETARY: [
    "dashboard.view",
    "councils.view",
    "specialties.view",
    "applicants.view",
    "applicants.manage",
    "analytics.view",
  ],
  COUNCIL_MEMBER: ["dashboard.view", "councils.view"],
  SEMINAR_MEMBER: ["dashboard.view"],
  SUPERVISOR: ["dashboard.view"],
  REVIEWER: ["dashboard.view"],
  APPLICANT: ["dashboard.view"],
};

export function isGlobalRole(role: Role): boolean {
  return GLOBAL_ROLES.includes(role);
}

/**
 * Faol rol tayinlovi `assignment` doirasida `permission` bormi?
 * `councilId` berilsa — kengashga bog'langan rol faqat o'z kengashi uchun ruxsat oladi.
 */
export function can(
  assignment: Pick<RoleAssignment, "role" | "council_id" | "is_active"> | null | undefined,
  permission: Permission,
  councilId?: string | null,
): boolean {
  if (!assignment || !assignment.is_active) return false;
  if (!ROLE_PERMISSIONS[assignment.role].includes(permission)) return false;
  if (isGlobalRole(assignment.role)) return true;
  if (councilId === undefined) return true; // ro'yxat darajasi: natijalar keyin filtrlanadi
  return councilId !== null && assignment.council_id === councilId;
}

/** Faol rol uchun ko'rinadigan kengashlar: null = barchasi */
export function accessibleCouncilIds(
  assignment: Pick<RoleAssignment, "role" | "council_id" | "is_active"> | null | undefined,
): string[] | null {
  if (!assignment || !assignment.is_active) return [];
  if (isGlobalRole(assignment.role)) return null;
  return assignment.council_id ? [assignment.council_id] : [];
}

/** Rol tayinlovining to'g'riligi: global rol kengashsiz, boshqalar kengash bilan. */
export function validateAssignmentScope(role: Role, councilId: string | null): string | null {
  if (isGlobalRole(role) && councilId) return "Global rol kengashga biriktirilmaydi";
  if (!isGlobalRole(role) && !councilId) return "Bu rol uchun ilmiy kengash tanlanishi shart";
  return null;
}
