# ARCHITECTURE

## Qatlamlar
```
app/(auth)/*, app/(dashboard)/*     — Server Components (sahifalar), requireSession / requirePagePermission
components/*                        — UI (client komponentlar faqat interaktivlik uchun)
features/*/actions.ts               — Server Actions: Zod validatsiya → requirePermission → DataStore
features/*/(phase|kpi|initial-config) — sof domen mantiqi (testlangan)
lib/data/store.ts                   — DataStore interfeysi (Clean Architecture chegarasi)
  ├─ supabase-store.ts              — production: foydalanuvchi JWT bilan (RLS), admin amallar service role
  └─ demo-store.ts                  — faqat lokal: JSON fayl, production’da bloklangan
lib/auth/                           — permissions (RBAC matritsa), session, demo-session
lib/security/                       — parol generatori/xesh, parol siyosati, login generatori, rate limit
lib/integrations/registry.ts        — integratsiyalar reyestri (Not Configured holati)
proxy.ts                            — 1-qatlam: cookie yo‘q => /login; Supabase token yangilash
supabase/migrations, seed           — PostgreSQL sxemasi, RLS, storage
```

## Avtorizatsiya — 3 qatlam
1. **UI**: sidebar va tugmalar `can()` bo‘yicha yashiriladi (faqat qulaylik).
2. **Server**: har bir action/sahifa `requirePermission(perm, councilId)` — rad etilganda `authz.denied` audit.
3. **DB (RLS)**: `has_permission()`, `can_view_council()`, `can_view_applicant()` — deny-by-default.

## Multi-tenant / multi-council
- `organization_id` — tashkilot darajasi (kelajakda boshqa universitetlar).
- `council_id` — har bir kengashga bog‘liq yozuvda. Kengash roli faqat o‘z `council_id` si doirasida.
- Global rollar: SUPER_ADMIN, UNIVERSITY_ADMIN. Qolgan 8 rol — kengashga bog‘langan.
- Bir foydalanuvchi — bitta login, bir nechta `user_role_assignments`. Role Switcher faol rolni
  httpOnly cookie’da saqlaydi va har so‘rovda foydalanuvchi tayinlovlariga nisbatan tekshiriladi.
  Eslatma: RLS foydalanuvchining barcha faol rollari birlashmasini qo‘llaydi; server qatlami faol rolni.

## Sessiya
- Supabase: `@supabase/ssr` cookie sessiyasi, `auth.getUser()` server tomonida tekshiriladi.
- Demo: HMAC-imzolangan httpOnly cookie + serverdagi sessiya yozuvi (bekor qilish mumkin).

## Storage Adapter (12-bosqich)
`lib/storage/` — `StorageAdapter` interfeysi (put/getSignedUrl/delete) bilan Supabase, S3 va lokal
server implementatsiyalari; yo‘l formati `{council_id}/{applicant_id}/{document_id}/{version}-{file}`.

## Texnologiyalar
Next.js 16.5 (Turbopack), React 19, TypeScript 5, Tailwind CSS 4, Supabase (`@supabase/ssr`),
Zod 4, React Hook Form, Recharts, Motion, Lucide, Sonner, Vitest, Playwright, PGlite (DB testlari).
Keyingi bosqichlarda (kerak bo‘lganda o‘rnatiladi): TanStack Table, FullCalendar, DOCX shablon dvigateli, ExcelJS, PDF generator.
