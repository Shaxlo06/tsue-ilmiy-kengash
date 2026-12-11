# IMPLEMENTATION_STATUS

Oxirgi yangilanish: 2026-12-11 · Bosqichlar 1–8 (+ 11-bosqich Workflow Engine)

## Bajarildi ✅
| Vazifa | Natija |
|---|---|
| PROJECT_PLAN.md, CLAUDE.md va boshqa hujjatlar | 10 ta hujjat + `.env.example`, `.gitignore` |
| Texnik arxitektura | `DataStore` interfeysi; `SupabaseStore` (RLS) va `DemoStore` (faqat lokal) |
| Design System | Tokenlar (light/dark), Manrope, `components/ui/*`, geometrik SVG tekstura, vaqtinchalik logotip |
| Login sahifasi | Login/parol, ko‘rsatish/yashirish, “Meni eslab qolish”, parolni unutdingizmi, til (uz/ru/en), texnik yordam |
| Super Admin dashboard | 11 ta KPI (real hisob, bosilganda filtrlangan sahifa), bosqichlar grafigi + jadval ko‘rinishi, kengashlar kesimi |
| Sidebar va Header | 10 rol uchun menyu, yig‘iladigan sidebar va guruhlar, mobil drawer, global qidiruv (Ctrl+K), bildirishnomalar, profil, Role Switcher, Council Switcher, breadcrumb, dark mode |
| Ilmiy kengashlar moduli | Ro‘yxat/qidiruv, yaratish, tahrirlash, arxivlash/tiklash, ixtisoslik biriktirish (doimiy/bir martalik, PhD/DSc), pasport, tarkib, OAK tasdiq holati |
| Ixtisosliklar | CRUD + arxivlash (faol kengashga biriktirilgan bo‘lsa rad etiladi) |
| Foydalanuvchilar | Yaratish (login taklifi, kolliziya tekshiruvi, 18 belgili vaqtinchalik parol bir marta), tahrir, rol biriktirish/bekor qilish, faollashtirish/nofaol/bloklash, blokdan chiqarish, parol tiklash, majburiy almashtirish, sessiyalar, kirishlar tarixi |
| Supabase migratsiyalari | 10 fayl, 70+ jadval, enumlar, CHECK/UNIQUE/EXCLUDE cheklovlari, triggerlar, ko‘rinishlar, RLS, private storage; seed |
| Auth va RBAC | Majburiy parol almashtirish, lockout, rate limiting, `requirePermission`, `proxy.ts`, RLS; bootstrap skripti |
| **8. Ilmiy kotib kabineti** | Talabgorni ro‘yxatga olish/tahrirlash (kengash ixtisosligi va daraja tekshiruvi; Super Admin uchun ixtiyoriy hisob yaratish), talabgor kartasi: joriy bosqich paneli, majburiy bandlar checklisti (tasdiqlash / izoh bilan qaytarish / bekor qilish), holat-muddat-mas’ul-izoh, keyingi bosqichga o‘tish, istisno (sabab bilan), ortga qaytarish, 19 bosqichli timeline, o‘zgarmas o‘tishlar tarixi; ro‘yxatda holat filtri va muddat ustuni; dashboard’da “Diqqat talab qiladi” bloki; talabgor kabinetida joriy bandlar holati |
| **Workflow Engine** | `features/workflow/engine.ts` + `0011_workflow_engine.sql` — qoidalar DB triggerlari bilan majburiy (REST orqali chetlab o‘tib bo‘lmaydi), OVERDUE avtomatik, talabgorga bildirishnoma, audit. 42 ta band va bosqich muddatlari seed’da |
| Qo‘shimcha | Talabgorlar ro‘yxati (filtrlar), Rollar matritsasi, Audit jurnali, Integratsiyalar (barchasi Not Configured), Qidiruv, Profil, 403/404, skeleton loading |

## Test natijalari (2026-12-11)
| Tekshiruv | Natija |
|---|---|
| ESLint | 0 xato, 0 ogohlantirish |
| TypeScript (`next typegen && tsc`) | 0 xato |
| Unit testlar (`tests/unit`) | 55 ✓ — RBAC, parol, login generatori, rate limit, KPI, DemoStore (CRUD, auth, v1→v2 yangilash, workflow), demo-production ajratish, Workflow Engine (o‘tish, istisno, qaytarish, muddat), seed sinxronligi |
| DB testlar (`tests/db`, PGlite’da haqiqiy migratsiyalar) | 47 ✓ — RLS/RBAC/cross-council (29) + workflow qoidalari (18): bandlarsiz o‘tish, REST orqali chetlab o‘tish, istisno sababi, ortga qaytarish, OVERDUE, mas’ul shaxs, tarix o‘zgarmasligi, talabgor faqat o‘zini ko‘rishi |
| Production build | ✓ (ogohlantirishsiz) |
| Playwright E2E (`tests/e2e`, demo rejim) | 11 ✓ — jumladan kotibning to‘liq oqimi (ro‘yxatga olish → bandlar → o‘tish → kamchilik → istisno → qaytarish → boshqa kengash 404) |

## Hali bajarilmagan / cheklovlar ⏳
- **Supabase rejimi real loyihada sinovdan o‘tmagan** — ulanish ma’lumotlari berilmagan. Migratsiyalar PGlite’da
  (Supabase auth/storage taqlidi bilan) tekshirilgan; `SupabaseStore` kodi tip-tekshirilgan, lekin jonli bazada emas.
- 2FA (TOTP), ko‘p instansli rate limiting, CSP — 24-bosqich.
- Rus/ingliz tarjimasi: login, menyu va umumiy elementlar; sahifa matnlari hozircha o‘zbekcha.
- Qo‘shimcha vakolatlar (seminar raisi, texnik kotib…) uchun UI; rais o‘rinbosari vakolatlarini sozlash.
- 8–25-bosqichlar modullari (sidebar’da faolsiz “Keyingi bosqich”).
- Hujjat (fayl) yuklash — 12-bosqich; hozir checklist bandlari kotib tomonidan qo‘lda tasdiqlanadi.
- Workflow shablonini tahrirlovchi UI (yangi versiya, bandlarni o‘zgartirish) — Super Admin uchun keyinroq.
- Talabgorni arxivlash/o‘chirish UI’si yo‘q.
- Muddat yaqinlashganda email/Telegram eslatmalari — 19-bosqich (hozir faqat in-app).
- Rasmiy logotip va asl geometrik rasm — o‘rinbosarlar ishlatilgan.

## Keyingi bosqichga tayyorlik
12-bosqich (Hujjatlar boshqaruvi): checklist bandlari `document_types` ga bog‘langan, private bucketlar va
`document_versions` jadvali tayyor — fayl yuklash bandni “tekshiruvda” holatiga o‘tkazadi, tasdiqlash oqimi o‘zgarmaydi.
