import type { Role } from "@/types/domain";

export const USERNAME_RE = /^[a-z][a-z0-9]*(\.[a-z0-9]+)*$/;

const ROLE_PREFIX: Record<Role, string> = {
  SUPER_ADMIN: "admin",
  UNIVERSITY_ADMIN: "prorektor",
  COUNCIL_CHAIR: "rais",
  DEPUTY_CHAIR: "raisorin",
  SCIENTIFIC_SECRETARY: "kotib",
  COUNCIL_MEMBER: "azo",
  SEMINAR_MEMBER: "seminar",
  SUPERVISOR: "rahbar",
  REVIEWER: "opponent",
  APPLICANT: "phd",
};

/** Yagona (takrorlanmaydigan) rollarda raqamli qo'shimcha yo'q: rais.2303 */
const SINGLETON: Role[] = ["COUNCIL_CHAIR", "DEPUTY_CHAIR", "SCIENTIFIC_SECRETARY"];

/**
 * Login taklifi: rais.2303, azo.2303.001, phd.2026.0001, dsc.2026.0001.
 * `taken` — mavjud loginlar to'plami; kolliziya bo'lsa keyingi raqam olinadi.
 */
export function suggestUsername(opts: {
  role: Role;
  councilShortCode?: string | null; // "23.03"
  degree?: "PHD" | "DSC";
  year?: number;
  taken: Set<string>;
}): string {
  const { role, taken } = opts;
  const council = (opts.councilShortCode ?? "").replace(/\D/g, "");
  if (role === "APPLICANT") {
    const prefix = opts.degree === "DSC" ? "dsc" : "phd";
    const year = opts.year ?? new Date().getFullYear();
    return nextFree(`${prefix}.${year}`, 4, taken);
  }
  const prefix = ROLE_PREFIX[role];
  if (role === "SUPER_ADMIN" || role === "UNIVERSITY_ADMIN") return nextFree(prefix, 3, taken);
  const base = council ? `${prefix}.${council}` : prefix;
  if (SINGLETON.includes(role) && !taken.has(base)) return base;
  return nextFree(base, 3, taken);
}

function nextFree(base: string, pad: number, taken: Set<string>): string {
  for (let i = 1; i < 10 ** pad; i++) {
    const candidate = `${base}.${String(i).padStart(pad, "0")}`;
    if (!taken.has(candidate)) return candidate;
  }
  throw new Error("Bo‘sh login topilmadi");
}
