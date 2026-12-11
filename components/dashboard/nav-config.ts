// Rolga mos sidebar konfiguratsiyasi. `planned: true` — hali amalga oshirilmagan
// modul: sidebar'da faolsiz holatda "Keyingi bosqich" belgisi bilan ko'rsatiladi
// (ishlamaydigan tugma qoldirmaslik uchun havola emas).
import type { Role } from "@/types/domain";
import type { Permission } from "@/lib/auth/permissions";

export type IconName =
  | "home" | "building" | "book" | "users" | "shield" | "graduation" | "monitor" | "file" | "chart"
  | "plug" | "history" | "settings" | "clipboard" | "newspaper" | "presentation" | "scale" | "user-check"
  | "landmark" | "message" | "megaphone" | "calendar" | "mic" | "scroll" | "gavel" | "wand" | "archive"
  | "bell" | "folder" | "sparkles" | "list-checks" | "alert" | "vote" | "star";

export interface NavItem {
  label: string;
  href?: string;
  icon: IconName;
  permission?: Permission;
  planned?: boolean;
}
export interface NavGroup {
  label?: string;
  items: NavItem[];
}

const P = (label: string, icon: IconName): NavItem => ({ label, icon, planned: true });

const superAdmin: NavGroup[] = [
  { items: [
    { label: "Bosh sahifa", href: "/dashboard", icon: "home" },
    { label: "Ilmiy kengashlar", href: "/councils", icon: "building", permission: "councils.view" },
    { label: "Ixtisosliklar", href: "/specialties", icon: "book", permission: "specialties.view" },
    { label: "Foydalanuvchilar", href: "/users", icon: "users", permission: "users.view" },
    { label: "Rollar va vakolatlar", href: "/roles", icon: "shield", permission: "roles.view" },
    { label: "Talabgorlar", href: "/applicants", icon: "graduation", permission: "applicants.view" },
    P("Himoyalar monitoringi", "monitor"),
    P("Hujjatlar shablonlari", "file"),
    P("Analitika", "chart"),
    { label: "Integratsiyalar", href: "/integrations", icon: "plug", permission: "integrations.view" },
    { label: "Audit jurnali", href: "/audit", icon: "history", permission: "audit.view" },
    P("Tizim sozlamalari", "settings"),
  ] },
];

const universityAdmin: NavGroup[] = [
  { items: [
    { label: "Bosh sahifa", href: "/dashboard", icon: "home" },
    { label: "Ilmiy kengashlar", href: "/councils", icon: "building", permission: "councils.view" },
    { label: "Ixtisosliklar", href: "/specialties", icon: "book", permission: "specialties.view" },
    { label: "Talabgorlar", href: "/applicants", icon: "graduation", permission: "applicants.view" },
    P("Himoyalar dinamikasi", "chart"),
    P("Hisobotlar (Excel/PDF)", "file"),
  ] },
];

const chair: NavGroup[] = [
  { items: [
    { label: "Bosh sahifa", href: "/dashboard", icon: "home" },
    { label: "Kengash", href: "/councils", icon: "building", permission: "councils.view" },
    { label: "Talabgorlar", href: "/applicants", icon: "graduation", permission: "applicants.view" },
    { label: "Audit jurnali", href: "/audit", icon: "history", permission: "audit.view" },
  ] },
  { label: "Kengash faoliyati", items: [
    P("Dissertatsiyalar", "book"), P("Ekspert komissiyalari", "scale"), P("Seminar xulosalari", "presentation"),
    P("Opponentlar", "user-check"), P("Yetakchi tashkilotlar", "landmark"), P("Majlis kun tartibi", "list-checks"),
    P("Himoya jadvali", "calendar"), P("Qarorlar", "gavel"), P("Bayonnomalar", "scroll"), P("Ovoz berish natijalari", "vote"),
    P("Hisobotlar", "chart"),
  ] },
];

const secretary: NavGroup[] = [
  { items: [
    { label: "Bosh sahifa", href: "/dashboard", icon: "home" },
    { label: "Talabgorlar", href: "/applicants", icon: "graduation", permission: "applicants.view" },
    { label: "Yangi talabgor", href: "/applicants/new", icon: "user-check", permission: "applicants.manage" },
    { label: "Muddati o‘tganlar", href: "/applicants?status=OVERDUE", icon: "alert", permission: "applicants.view" },
    { label: "Kengash", href: "/councils", icon: "building", permission: "councils.view" },
  ] },
  { label: "Ekspertiza", items: [P("Hujjatlar ekspertizasi", "clipboard"), P("Ilmiy nashrlar", "newspaper"), P("Ilmiy seminar", "presentation"), P("Ekspert komissiyasi", "scale")] },
  { label: "Kengashga qabul", items: [P("Ilmiy kengashga qabul qilish", "user-check"), P("Opponentlar", "users"), P("Yetakchi tashkilot", "landmark"), P("Taqrizlar", "message")] },
  { label: "Himoya", items: [P("Himoya e’lonlari", "megaphone"), P("Himoya jadvali", "calendar"), P("Himoya jarayoni", "mic"), P("Bayonnomalar", "scroll"), P("Qarorlar", "gavel")] },
  { label: "Hujjatlar", items: [P("Hujjatlar generatori", "wand"), P("OAK hujjatlari", "landmark"), P("Raqamli arxiv", "archive"), P("Bildirishnomalar", "bell"), P("Hisobotlar", "chart")] },
];

const member: NavGroup[] = [
  { items: [
    { label: "Bosh sahifa", href: "/dashboard", icon: "home" },
    { label: "Kengash", href: "/councils", icon: "building", permission: "councils.view" },
    P("Majlislar jadvali", "calendar"), P("Talabgorlar va dissertatsiyalar", "graduation"), P("Ekspert xulosalari va taqrizlar", "message"),
    P("Kengash qarorlari", "gavel"), P("Ishtirok statistikasi", "chart"),
  ] },
];

const seminar: NavGroup[] = [
  { items: [
    { label: "Bosh sahifa", href: "/dashboard", icon: "home" },
    P("Biriktirilgan dissertatsiyalar", "book"), P("Seminar jadvali", "calendar"), P("Ekspertiza mezonlari", "list-checks"),
    P("Ekspert xulosasi", "clipboard"), P("Seminar bayonnomasi", "scroll"),
  ] },
];

const supervisor: NavGroup[] = [
  { items: [
    { label: "Bosh sahifa", href: "/dashboard", icon: "home" },
    P("Biriktirilgan talabgorlar", "graduation"), P("Ilmiy nashrlar", "newspaper"), P("Hujjatlar holati", "folder"), P("Ilmiy rahbar xulosasi", "clipboard"),
  ] },
];

const reviewer: NavGroup[] = [
  { items: [
    { label: "Bosh sahifa", href: "/dashboard", icon: "home" },
    P("Biriktirilgan dissertatsiyalar", "book"), P("Taqriz yuklash", "message"), P("Savollar va kamchiliklar", "alert"), P("Himoya sanasi", "calendar"),
  ] },
];

const applicant: NavGroup[] = [
  { items: [
    { label: "Bosh sahifa", href: "/dashboard", icon: "home" },
    P("Shaxsiy ma’lumotlar", "users"), P("Dissertatsiya", "book"), P("Avtoreferat", "file"), P("Ilmiy nashrlar", "newspaper"),
    P("Joriy etish hujjatlari", "folder"), P("Hujjatlar checklisti", "list-checks"), P("Ilmiy seminar", "presentation"),
    P("Ekspertiza natijalari", "clipboard"), P("Taqrizlar", "message"), P("Kamchiliklar va javoblar", "alert"),
    P("Himoya jarayoni", "mic"), P("OAK jarayoni", "landmark"), P("Bildirishnomalar", "bell"), P("AI yordamchi", "sparkles"),
  ] },
];

export const NAV_BY_ROLE: Record<Role, NavGroup[]> = {
  SUPER_ADMIN: superAdmin,
  UNIVERSITY_ADMIN: universityAdmin,
  COUNCIL_CHAIR: chair,
  DEPUTY_CHAIR: chair,
  SCIENTIFIC_SECRETARY: secretary,
  COUNCIL_MEMBER: member,
  SEMINAR_MEMBER: seminar,
  SUPERVISOR: supervisor,
  REVIEWER: reviewer,
  APPLICANT: applicant,
};
