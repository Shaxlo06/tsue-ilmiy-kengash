// Dastlabki konfiguratsiya (master prompt §4). Rasmiy OAK qarorlari asosida
// administrator tomonidan tasdiqlanadi: config_verified=false holatida yuklanadi.
// SQL ekvivalenti: supabase/seed/0001_initial_config.sql
import type { StageRequirement, WorkflowStageDef } from "@/types/domain";

export const INITIAL_ORGANIZATION = {
  name: "Toshkent davlat iqtisodiyot universiteti",
  short_name: "TSUE",
};

export const INITIAL_SPECIALTIES: { code: string; name: string }[] = [
  { code: "08.00.01", name: "Iqtisodiyot nazariyasi" },
  { code: "08.00.02", name: "Makroiqtisodiyot" },
  { code: "08.00.03", name: "Sanoat iqtisodiyoti" },
  { code: "08.00.06", name: "Ekonometrika va statistika" },
  { code: "08.00.07", name: "Moliya, pul muomalasi va kredit" },
  { code: "08.00.08", name: "Buxgalteriya hisobi, iqtisodiy tahlil va audit" },
  { code: "08.00.11", name: "Marketing" },
  { code: "08.00.12", name: "Mintaqaviy iqtisodiyot" },
  { code: "08.00.13", name: "Menejment" },
  { code: "08.00.15", name: "Tadbirkorlik va kichik biznes iqtisodiyoti" },
  { code: "08.00.16", name: "Raqamli iqtisodiyot va xalqaro raqamli integratsiya" },
];

export const INITIAL_COUNCILS: { number: number; code: string; specialties: string[] }[] = [
  { number: 1, code: "DSc.03/2025.27.12.I.23.01", specialties: ["08.00.07", "08.00.08"] },
  { number: 2, code: "DSc.03/2025.27.12.I.23.02", specialties: ["08.00.01", "08.00.02", "08.00.06"] },
  { number: 3, code: "DSc.03/2025.27.12.I.23.03", specialties: ["08.00.03", "08.00.12", "08.00.16"] },
  { number: 4, code: "DSc.03/2025.27.12.I.23.04", specialties: ["08.00.11", "08.00.13", "08.00.15"] },
  { number: 5, code: "DSc.03/2025.27.12.I.23.05", specialties: ["08.00.07", "08.00.08"] },
];

/** Kengash shifridan qisqa kod: "DSc.03/2025.27.12.I.23.03" -> "23.03" */
export function shortCouncilCode(code: string): string {
  const m = code.match(/(\d{2}\.\d{2})$/);
  return m ? m[1] : code;
}

/**
 * Dastlabki workflow shabloni (master prompt §11). Hardcode qilingan qoida EMAS:
 * DB'da workflow_template_versions sifatida saqlanadi va Super Admin tahrirlaydi.
 */
export const INITIAL_WORKFLOW_STAGES: WorkflowStageDef[] = [
  { order: 1, code: "REGISTRATION", name: "Talabgorni ro‘yxatga olish", phase: "registration", mandatory: true, default_duration_days: 7 },
  { order: 2, code: "DOCUMENT_SUBMISSION", name: "Dastlabki hujjatlarni topshirish", phase: "registration", mandatory: true, default_duration_days: 14 },
  { order: 3, code: "PRELIMINARY_EXPERTISE", name: "Hujjatlarning dastlabki ekspertizasi", phase: "expertise", mandatory: true, default_duration_days: 30 },
  { order: 4, code: "PRELIMINARY_DISCUSSION", name: "Dastlabki ilmiy muhokama", phase: "seminar", mandatory: true, default_duration_days: 21 },
  { order: 5, code: "SCIENTIFIC_SEMINAR", name: "Ilmiy seminar", phase: "seminar", mandatory: true, default_duration_days: 30 },
  { order: 6, code: "EXPERT_COMMISSION", name: "Ekspert komissiyasi", phase: "seminar", mandatory: true, default_duration_days: 30 },
  { order: 7, code: "COUNCIL_ACCEPTANCE", name: "Ilmiy kengashga qabul qilish", phase: "preparation", mandatory: true, default_duration_days: 14 },
  { order: 8, code: "OPPONENTS", name: "Rasmiy opponentlarni tayinlash", phase: "preparation", mandatory: true, default_duration_days: 14 },
  { order: 9, code: "LEADING_ORGANIZATION", name: "Yetakchi tashkilotni biriktirish", phase: "preparation", mandatory: true, default_duration_days: 30 },
  { order: 10, code: "ABSTRACT_DISTRIBUTION", name: "Avtoreferatni tayyorlash va tarqatish", phase: "preparation", mandatory: true, default_duration_days: 30 },
  { order: 11, code: "DEFENSE_ANNOUNCEMENT", name: "Himoya e’lonini shakllantirish", phase: "preparation", mandatory: true, default_duration_days: 7 },
  { order: 12, code: "REVIEWS_COLLECTION", name: "Taqrizlarni yig‘ish", phase: "preparation", mandatory: true, default_duration_days: 30 },
  { order: 13, code: "DEFENSE_PREPARATION", name: "Himoyaga tayyorgarlik", phase: "preparation", mandatory: true, default_duration_days: 14 },
  { order: 14, code: "DEFENSE", name: "Dissertatsiya himoyasi", phase: "defense", mandatory: true, default_duration_days: 7 },
  { order: 15, code: "VOTING_DECISION", name: "Ovoz berish va qaror", phase: "defense", mandatory: true, default_duration_days: 1 },
  { order: 16, code: "POST_DEFENSE_DOCS", name: "Himoyadan keyingi hujjatlar", phase: "defense", mandatory: true, default_duration_days: 14 },
  { order: 17, code: "OAK_SUBMISSION", name: "OAKga hujjatlarni taqdim etish", phase: "oak", mandatory: true, default_duration_days: 30 },
  { order: 18, code: "OAK_EXPERTISE", name: "OAK ekspertizasi va tasdiqlash", phase: "oak", mandatory: true, default_duration_days: 90 },
  { order: 19, code: "DIGITAL_ARCHIVE", name: "Raqamli arxiv", phase: "archive", mandatory: true, default_duration_days: 30 },
];

/**
 * Bosqichlarning majburiy bandlari (dastlabki konfiguratsiya, master prompt §11).
 * DB: document_types + stage_requirements. Super Admin o'zgartiradi; me'yoriy hujjat bilan tasdiqlanishi kerak.
 */
const R = (stage_code: string, items: [string, string][]): StageRequirement[] =>
  items.map(([code, name]) => ({ code, stage_code, name, mandatory: true }));

export const INITIAL_STAGE_REQUIREMENTS: StageRequirement[] = [
  ...R("REGISTRATION", [["PERSONAL_DATA", "Shaxsiy ma’lumotlar kiritildi"], ["SUPERVISOR_ASSIGNED", "Ilmiy rahbar (maslahatchi) biriktirildi"]]),
  ...R("DOCUMENT_SUBMISSION", [
    ["APPLICATION", "Ariza"], ["PERSONAL_RECORD", "Shaxsiy ma’lumotnoma"], ["CV", "Tarjimayi hol"], ["DIPLOMAS", "Diplomlar"],
    ["EXAM_DOCS", "Tegishli imtihon hujjatlari"], ["PUBLICATIONS_LIST", "Ilmiy ishlar ro‘yxati"], ["DISSERTATION", "Dissertatsiya"],
    ["ABSTRACT", "Avtoreferat"], ["IMPLEMENTATION_DOCS", "Joriy etish hujjatlari"], ["ORG_CONCLUSION", "Tegishli tashkilot xulosasi"],
  ]),
  ...R("PRELIMINARY_EXPERTISE", [["ANTIPLAGIARISM", "Antiplagiat natijasi kiritildi"], ["EXPERTISE_CONCLUSION", "Dastlabki ekspertiza xulosasi"]]),
  ...R("PRELIMINARY_DISCUSSION", [["DISCUSSION_PROTOCOL", "Muhokama bayonnomasi"]]),
  ...R("SCIENTIFIC_SEMINAR", [["SEMINAR_PROTOCOL", "Seminar bayonnomasi"], ["SEMINAR_CONCLUSION", "Seminar xulosasi (tavsiya etildi)"]]),
  ...R("EXPERT_COMMISSION", [["COMMISSION_CONCLUSION", "Ekspert komissiyasining yakuniy xulosasi"]]),
  ...R("COUNCIL_ACCEPTANCE", [["ACCEPTANCE_DECISION", "Qabul qilish to‘g‘risidagi qaror"], ["ACCEPTANCE_PROTOCOL", "Kengash majlisi bayonnomasi"]]),
  ...R("OPPONENTS", [["OPPONENT_CONSENTS", "Opponentlar roziligi"], ["COI_DECLARATIONS", "Manfaatlar to‘qnashuvi deklaratsiyalari"]]),
  ...R("LEADING_ORGANIZATION", [["REFERRAL_LETTER", "Rasmiy yo‘llanma xati"], ["LEADING_ORG_REVIEW", "Yetakchi tashkilot xulosasi"]]),
  ...R("ABSTRACT_DISTRIBUTION", [["FINAL_ABSTRACT", "Avtoreferatning yakuniy versiyasi"], ["DISTRIBUTION_LIST", "Tarqatish ro‘yxati va yetkazilganlik tasdig‘i"]]),
  ...R("DEFENSE_ANNOUNCEMENT", [["ANNOUNCEMENT", "Himoya e’loni tasdiqlandi"], ["OAK_ANNOUNCEMENT", "OAK e’loni havolasi kiritildi"]]),
  ...R("REVIEWS_COLLECTION", [["OPPONENT_REVIEWS", "Rasmiy opponentlar taqrizlari"], ["ABSTRACT_REVIEWS", "Avtoreferatga taqrizlar"]]),
  ...R("DEFENSE_PREPARATION", [["FINAL_CHECKLIST", "Hujjatlarning yakuniy checklisti"], ["AGENDA", "Majlis kun tartibi"]]),
  ...R("DEFENSE", [["ATTENDANCE", "Davomat va kvorum qayd etildi"], ["DEFENSE_PROTOCOL", "Himoya bayonnomasi"]]),
  ...R("VOTING_DECISION", [["COUNTING_PROTOCOL", "Hisob komissiyasi bayonnomasi"], ["COUNCIL_DECISION", "Ilmiy kengash qarori"]]),
  ...R("POST_DEFENSE_DOCS", [["TRANSCRIPT", "Stenogramma"], ["ATTESTATION_DOCS", "Attestatsiya hujjatlari"]]),
  ...R("OAK_SUBMISSION", [["OAK_PACKAGE", "OAK hujjatlar paketi shakllantirildi"], ["OAK_LETTER", "Chiqish xati raqami qayd etildi"]]),
  ...R("OAK_EXPERTISE", [["OAK_DECISION", "OAK qarori (ilmiy daraja tasdiqlandi) kiritildi"]]),
  ...R("DIGITAL_ARCHIVE", [["ARCHIVE_PACKAGE", "Yakuniy hujjatlar paketi arxivlandi"]]),
];
