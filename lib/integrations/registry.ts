import "server-only";
// Integratsiyalar reyestri. Rasmiy API/ruxsat bo'lmasa — "Not Configured".
// Hech bir integratsiya ishlayotgandek ko'rsatilmaydi: adapter amalga oshirilmagan
// bo'lsa, kalit mavjud bo'lsa ham holat "adapter_pending" bo'ladi.
export type IntegrationStatus = "not_configured" | "adapter_pending" | "active";

export interface IntegrationDef {
  key: string;
  name: string;
  purpose: string;
  env: string[];
  adapterImplemented: boolean;
  phase: number;
}

export const INTEGRATIONS: IntegrationDef[] = [
  { key: "oak", name: "OAK axborot tizimi", purpose: "Hujjatlar paketini yuborish va holatni kuzatish. Hozircha ZIP/DOCX/PDF eksport va qo‘lda qayd etish.", env: ["OAK_API_URL", "OAK_API_KEY"], adapterImplemented: false, phase: 23 },
  { key: "oneid", name: "OneID", purpose: "Davlat yagona identifikatsiya tizimi orqali kirish", env: ["ONEID_CLIENT_ID", "ONEID_CLIENT_SECRET"], adapterImplemented: false, phase: 23 },
  { key: "eimzo", name: "E-IMZO", purpose: "Elektron raqamli imzo (faqat vakolatli integratsiya orqali)", env: ["EIMZO_API_URL"], adapterImplemented: false, phase: 23 },
  { key: "orcid", name: "ORCID", purpose: "Muallif profillari va nashrlarni import qilish", env: ["ORCID_CLIENT_ID", "ORCID_CLIENT_SECRET"], adapterImplemented: false, phase: 13 },
  { key: "crossref", name: "Crossref", purpose: "DOI bo‘yicha nashr metama’lumotlarini tekshirish", env: ["CROSSREF_MAILTO"], adapterImplemented: false, phase: 13 },
  { key: "scopus", name: "Scopus", purpose: "Indekslanganlikni tekshirish (litsenziya talab qilinadi)", env: ["SCOPUS_API_KEY"], adapterImplemented: false, phase: 23 },
  { key: "wos", name: "Web of Science", purpose: "Indekslanganlikni tekshirish (litsenziya talab qilinadi)", env: ["WOS_API_KEY"], adapterImplemented: false, phase: 23 },
  { key: "antiplagiat", name: "Antiplagiat tizimi", purpose: "Rasmiy antiplagiat xulosasini olish", env: ["ANTIPLAGIAT_API_KEY"], adapterImplemented: false, phase: 23 },
  { key: "telegram", name: "Telegram Bot", purpose: "Bildirishnomalar (maxfiy hujjat va parollarsiz)", env: ["TELEGRAM_BOT_TOKEN"], adapterImplemented: false, phase: 19 },
  { key: "email", name: "Email xizmati", purpose: "Bildirishnomalar va aktivatsiya havolalari", env: ["SMTP_URL"], adapterImplemented: false, phase: 19 },
  { key: "local", name: "Universitet lokal serveri", purpose: "Fayllarni lokal saqlash (Storage Adapter)", env: ["LOCAL_STORAGE_PATH"], adapterImplemented: false, phase: 12 },
  { key: "s3", name: "S3-compatible Storage", purpose: "Fayllarni S3 mos omborda saqlash (Storage Adapter)", env: ["S3_ENDPOINT", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY", "S3_BUCKET"], adapterImplemented: false, phase: 12 },
  { key: "ai", name: "AI API", purpose: "AI yordamchi va dissertatsiya tahlili (tavsiyaviy)", env: ["AI_API_KEY"], adapterImplemented: false, phase: 21 },
  { key: "stt", name: "Speech-to-Text API", purpose: "Seminar va himoya transkripsiyasi", env: ["SPEECH_TO_TEXT_API_KEY"], adapterImplemented: false, phase: 22 },
];

export function integrationStatus(def: IntegrationDef): IntegrationStatus {
  const hasEnv = def.env.every((k) => Boolean(process.env[k]));
  if (!hasEnv) return "not_configured";
  return def.adapterImplemented ? "active" : "adapter_pending";
}
