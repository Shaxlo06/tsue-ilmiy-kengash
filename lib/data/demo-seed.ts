import "server-only";
// DEMO seed: faqat lokal demo rejim uchun. Barcha yozuvlar is_demo=true.
// Ismlar to'qima (fiktiv) — real shaxslarga tegishli emas.
import { randomUUID } from "node:crypto";
import type { Applicant, Council, Notification, Profile, Role, RoleAssignment, Specialty, WorkflowStatus } from "@/types/domain";
import {
  INITIAL_COUNCILS,
  INITIAL_ORGANIZATION,
  INITIAL_SPECIALTIES,
  INITIAL_STAGE_REQUIREMENTS,
  INITIAL_WORKFLOW_STAGES,
  shortCouncilCode,
} from "@/features/councils/initial-config";
import { generateTemporaryPassword, hashPassword } from "@/lib/security/password";
import type { DemoDb } from "./demo-store";
import { hydrateDemoApplicant } from "./demo-workflow";
import { todayIso } from "@/features/workflow/engine";

const FIRST = ["Aziz", "Dilnoza", "Jasur", "Malika", "Sardor", "Nodira", "Bekzod", "Gulnora", "Otabek", "Shahnoza", "Rustam", "Feruza", "Javlon", "Madina", "Ulug‘bek", "Zarina", "Sherzod", "Kamola", "Timur", "Nilufar"];
const LAST = ["Karimov", "Rahimova", "Tursunov", "Yusupova", "Ergashev", "Qodirova", "Abdullayev", "Nazarova", "Saidov", "Mirzayeva", "Xolmatov", "Ismoilova", "Hamidov", "Sobirova", "Normatov", "Aminova"];
const TOPICS = [
  "Tijorat banklarida kredit risklarini boshqarish mexanizmlarini takomillashtirish",
  "Raqamli iqtisodiyot sharoitida kichik biznesni rivojlantirish",
  "Hududiy sanoat klasterlarining samaradorligini oshirish",
  "Makroiqtisodiy barqarorlikni ta’minlashda monetar siyosat",
  "Xalqaro moliyaviy hisobot standartlarini joriy etish",
  "Ekonometrik modellar asosida inflyatsiyani prognozlash",
  "Marketing strategiyalarini raqamli platformalarda shakllantirish",
  "Korporativ boshqaruvda strategik menejment usullari",
  "Davlat byudjeti daromadlarini optimallashtirish",
  "Ichki audit tizimini raqamlashtirish",
];

/** Deterministik PRNG (mulberry32) — har safar bir xil demo taqsimot */
function prng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export async function buildDemoSeed(): Promise<{ db: DemoDb; credentials: { username: string; password: string; label: string }[] }> {
  const rnd = prng(2303);
  const pick = <T,>(arr: T[]) => arr[Math.floor(rnd() * arr.length)];
  const ts = new Date().toISOString();
  const orgId = randomUUID();

  const specialties: Specialty[] = INITIAL_SPECIALTIES.map((s) => ({
    id: randomUUID(),
    ...s,
    status: "active",
    created_at: ts,
    updated_at: ts,
  }));
  const specByCode = new Map(specialties.map((s) => [s.code, s]));

  const profiles: Profile[] = [];
  const password_hashes: Record<string, string> = {};
  const assignments: RoleAssignment[] = [];
  const credentials: { username: string; password: string; label: string }[] = [];

  async function user(username: string, full_name: string, label: string, roles: [Role, string | null][], extra: Partial<Profile> = {}) {
    const p: Profile = {
      id: randomUUID(),
      username,
      full_name,
      email: null,
      phone: null,
      academic_degree: null,
      academic_title: null,
      position: null,
      organization_id: orgId,
      status: "active",
      must_change_password: false, // demo qulayligi; UI orqali yaratilganlar uchun true
      failed_attempts: 0,
      locked_until: null,
      last_login_at: null,
      preferred_locale: "uz",
      is_demo: true,
      created_at: ts,
      updated_at: ts,
      ...extra,
    };
    const password = generateTemporaryPassword();
    password_hashes[p.id] = await hashPassword(password);
    profiles.push(p);
    for (const [role, council_id] of roles)
      assignments.push({ id: randomUUID(), user_id: p.id, role, council_id, is_active: true, created_at: ts });
    credentials.push({ username, password, label });
    return p;
  }

  const fio = () => `${pick(LAST)} ${pick(FIRST)} (demo)`;

  const superAdmin = await user("superadmin", "Tizim administratori (demo)", "Super Admin", [["SUPER_ADMIN", null]]);
  await user("rektor.001", fio(), "Rektor", [["UNIVERSITY_ADMIN", null]], { position: "Rektor" });
  await user("prorektor.001", fio(), "Prorektor", [["UNIVERSITY_ADMIN", null]], { position: "Ilmiy ishlar bo‘yicha prorektor" });

  const councils: Council[] = [];
  for (const ic of INITIAL_COUNCILS) {
    const id = randomUUID();
    const sc = shortCouncilCode(ic.code).replace(".", "");
    const chair = await user(`rais.${sc}`, fio(), `Kengash raisi ${ic.number}`, [["COUNCIL_CHAIR", id]], { academic_degree: "i.f.d.", academic_title: "professor" });
    const deputy = await user(`raisorin.${sc}`, fio(), `Rais o‘rinbosari ${ic.number}`, [["DEPUTY_CHAIR", id]], { academic_degree: "i.f.d." });
    const secretary = await user(`kotib.${sc}`, fio(), `Ilmiy kotib ${ic.number}`, [["SCIENTIFIC_SECRETARY", id]], { academic_degree: "i.f.n." });
    for (let i = 1; i <= 3; i++)
      await user(`azo.${sc}.${String(i).padStart(3, "0")}`, fio(), `Kengash a’zosi ${ic.number}`, [["COUNCIL_MEMBER", id]], { academic_degree: "i.f.d." });
    councils.push({
      id,
      organization_id: orgId,
      number: ic.number,
      code: ic.code,
      name: `Ilmiy kengash №${ic.number}`,
      oak_decision_number: null,
      oak_decision_date: null,
      term_start: null,
      term_end: null,
      chair_id: chair.id,
      deputy_chair_id: deputy.id,
      secretary_id: secretary.id,
      is_one_time: false,
      degree_phd: true,
      degree_dsc: true,
      status: "active",
      config_verified: false,
      is_demo: true,
      specialties: ic.specialties.map((code) => ({ specialty_id: specByCode.get(code)!.id, kind: "permanent", degree_phd: true, degree_dsc: true })),
      created_at: ts,
      updated_at: ts,
      created_by: superAdmin.id,
    });
  }

  // Bir foydalanuvchi bir nechta kengashda turli rollarda (Role Switcher namoyishi)
  const multi = profiles.find((p) => p.username === "azo.2303.001")!;
  assignments.push({ id: randomUUID(), user_id: multi.id, role: "SEMINAR_MEMBER", council_id: councils[2].id, is_active: true, created_at: ts });
  assignments.push({ id: randomUUID(), user_id: multi.id, role: "COUNCIL_MEMBER", council_id: councils[3].id, is_active: true, created_at: ts });

  await user("seminar.2303.001", fio(), "Seminar a’zosi", [["SEMINAR_MEMBER", councils[2].id]]);
  await user("rahbar.2303.001", fio(), "Ilmiy rahbar", [["SUPERVISOR", councils[2].id]], { academic_degree: "i.f.d." });
  await user("opponent.2303.001", fio(), "Opponent", [["REVIEWER", councils[2].id]], { academic_degree: "i.f.d." });

  // Talabgorlar: bosqichlar bo'yicha deterministik taqsimot
  const statuses: WorkflowStatus[] = ["IN_PROGRESS", "UNDER_REVIEW", "SUBMITTED", "REVISION_REQUIRED", "COMPLETED", "SCHEDULED"];
  const applicants: Applicant[] = [];
  let phdN = 0;
  let dscN = 0;
  for (let i = 0; i < 42; i++) {
    const council = councils[i % councils.length];
    const spec = pick(council.specialties);
    const degree = rnd() < 0.72 ? "PHD" : "DSC";
    const stage = INITIAL_WORKFLOW_STAGES[Math.floor(rnd() * INITIAL_WORKFLOW_STAGES.length)];
    const status: WorkflowStatus = stage.code === "DIGITAL_ARCHIVE" ? "COMPLETED" : pick(statuses);
    const full_name = fio();
    let profile_id: string | null = null;
    if (i < 2) {
      const username = degree === "PHD" ? `phd.2026.${String(++phdN).padStart(4, "0")}` : `dsc.2026.${String(++dscN).padStart(4, "0")}`;
      profile_id = (await user(username, full_name, `Talabgor ${degree}`, [["APPLICANT", council.id]])).id;
    }
    applicants.push({
      id: randomUUID(),
      profile_id,
      full_name,
      degree_type: degree,
      council_id: council.id,
      specialty_id: spec.specialty_id,
      dissertation_title: pick(TOPICS),
      supervisor_name: fio(),
      current_stage_code: stage.code,
      current_stage_status: status,
      defense_date: stage.order >= 13 ? new Date(Date.now() + (stage.order - 14) * 7 * 864e5).toISOString().slice(0, 10) : null,
      oak_approved: stage.code === "DIGITAL_ARCHIVE" || (stage.code === "OAK_EXPERTISE" && status === "COMPLETED"),
      is_demo: true,
      created_at: ts,
      updated_at: ts,
    });
  }

  const notifications: Notification[] = [
    { type: "document.uploaded", title: "Yangi hujjat yuklandi", body: "Talabgor avtoreferatning yangi versiyasini yukladi.", link: "/applicants" },
    { type: "deadline.approaching", title: "Deadline yaqinlashmoqda", body: "3 ta talabgorning taqriz topshirish muddati 5 kun ichida tugaydi.", link: "/applicants?phase=preparation" },
    { type: "system", title: "Dastlabki konfiguratsiya tasdiqlanmagan", body: "Ilmiy kengashlar ma’lumotlari OAK qarorlari asosida tasdiqlanishi kerak.", link: "/councils" },
  ].map((n, i) => ({ ...n, id: randomUUID(), user_id: superAdmin.id, read_at: null, created_at: new Date(Date.now() - i * 3600_000).toISOString() }));

  const today = todayIso();
  const system = { id: superAdmin.id, name: superAdmin.full_name };
  return {
    credentials,
    db: {
      version: 2,
      organization: { id: orgId, ...INITIAL_ORGANIZATION },
      specialties,
      councils,
      profiles,
      password_hashes,
      assignments,
      workflow_stages: INITIAL_WORKFLOW_STAGES,
      stage_requirements: INITIAL_STAGE_REQUIREMENTS,
      applicants: applicants.map((a, i) => hydrateDemoApplicant(a, INITIAL_WORKFLOW_STAGES, INITIAL_STAGE_REQUIREMENTS, today, i, system)),
      audit_logs: [],
      notifications,
      sessions: [],
    },
  };
}
