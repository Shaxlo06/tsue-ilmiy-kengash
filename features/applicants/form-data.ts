import "server-only";
import type { SessionContext } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { getStore } from "@/lib/data";
import { shortCouncilCode } from "@/features/councils/initial-config";
import type { CouncilOption } from "@/components/applicants/applicant-form";

/** Talabgor formasi uchun: faol rol applicants.manage huquqiga ega bo'lgan faol kengashlar */
export async function manageableCouncilOptions(s: SessionContext): Promise<CouncilOption[]> {
  const store = getStore();
  const [councils, specialties] = await Promise.all([store.listCouncils({ councilIds: s.councilIds }), store.listSpecialties()]);
  const spec = new Map(specialties.map((x) => [x.id, x]));
  return councils
    .filter((c) => c.status === "active" && can(s.active, "applicants.manage", c.id))
    .map((c) => ({
      id: c.id,
      label: `${shortCouncilCode(c.code)} — ${c.name}`,
      specialties: c.specialties
        .filter((cs) => spec.has(cs.specialty_id))
        .map((cs) => ({ id: cs.specialty_id, label: `${spec.get(cs.specialty_id)!.code} — ${spec.get(cs.specialty_id)!.name}`, phd: cs.degree_phd, dsc: cs.degree_dsc })),
    }));
}
