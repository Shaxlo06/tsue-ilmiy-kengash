@AGENTS.md

# TSUE Ilmiy Kengash — loyiha qoidalari

Toshkent davlat iqtisodiyot universiteti ilmiy kengashlari (PhD/DSc himoyalari) uchun
ko‘p kengashli, rolga asoslangan platforma. Asosiy til — o‘zbek (lotin); ru/en — qo‘shimcha.

## Arxitektura (qisqa)
- Next.js 16 App Router + TypeScript. `middleware` emas — `proxy.ts`. `cacheComponents` o‘chirilgan.
- UI → `features/*/actions.ts` (server actions) → `lib/data/store.ts` (`DataStore`) →
  `SupabaseStore` (production, RLS) yoki `DemoStore` (faqat lokal, `.demo-data/`).
- Ruxsatlar yagona manbasi: `lib/auth/permissions.ts`. DB tomoni: `supabase/seed/0001_initial_config.sql`
  (`role_permissions`) — ikkalasi bir xil bo‘lishi SHART.
- Batafsil: ARCHITECTURE.md, DATABASE_SCHEMA.md, PERMISSIONS_MATRIX.md, WORKFLOW_SPECIFICATION.md.

## Majburiy qoidalar
1. Har bir server action boshida `requirePermission(perm, councilId?)`; sahifada `requirePagePermission`.
   Frontend’da yashirish — faqat UX, xavfsizlik emas.
2. Kengashga bog‘liq har bir so‘rov `session.councilIds` bilan filtrlanadi; yangi jadval —
   `council_id` + `organization_id` + RLS policy (deny-by-default) + `tests/db` da test.
3. Muhim amal → audit log (`store.audit` / store ichida). Parol, kalit, maxfiy ovoz logga YOZILMAYDI.
4. Statistikani faqat real so‘rovdan hisoblang. Demo yozuvlar `is_demo=true` va UI’da DEMO belgisi.
5. Ishlamaydigan tugma qoldirmang: tayyor bo‘lmagan modul sidebar’da `planned: true` (faolsiz).
6. Integratsiya kaliti/adapteri bo‘lmasa — “Not Configured” (`lib/integrations/registry.ts`).
7. Kengashlar soni, ixtisosliklar, workflow bosqichlari hardcode qilinmaydi — DB konfiguratsiyasi.
   `features/councils/initial-config.ts` faqat dastlabki seed.
8. Service role kaliti faqat `lib/supabase/admin.ts` (server-only), avtorizatsiyadan keyin.
9. Vaqtinchalik parol: `generateTemporaryPassword()` (≥16, crypto), faqat bir marta ko‘rsatiladi.
10. AI natijalari — faqat tavsiyaviy; qaror qabul qilmaydi, antiplagiat xulosasi emas.
11. Production deploy, pullik API, destruktiv migratsiyadan oldin foydalanuvchi tasdig‘i.

## Dizayn
- Tokenlar `app/globals.css` (Primary #B9E9A9, Accent #329D50, Dark Green #174D30, ...).
  Rangni to‘g‘ridan-to‘g‘ri hex bilan yozmang — `bg-brand`, `text-accent`, `bg-secondary` va h.k.
- Komponentlar: `components/ui/*` (shadcn uslubidagi yengil komponentlar). Ixcham: `px-4 py-3` kartalar,
  `h-9` inputlar. Dashboard 1366×768 da ikki qator KPI + grafiklar.
- Geometrik tekstura: `public/brand/geo-pattern.svg` (`.geo-pattern`). Logotip: `public/brand/logo-placeholder.svg`
  (vaqtinchalik — rasmiy logotip bilan almashtiring).
- O‘zbek imlosi: o‘ (U+2018 ‘), g‘, ’ (tutuq belgisi U+2019).

## Buyruqlar
- `npm run dev` — lokal (Supabase sozlanmagan bo‘lsa avtomatik DEMO). Hisoblar: `.demo-data/credentials.txt`
- `npm run check` — lint + typecheck + unit/DB testlar + build
- `npm run test:e2e` — Playwright (port 3100, `.demo-data-e2e/`)
- `npm run demo:reset` — demo bazani qayta yaratish

## Har bir bosqich oxirida
IMPLEMENTATION_STATUS.md ni yangilang; `npm run check` va `npm run test:e2e` yashil bo‘lsin.
