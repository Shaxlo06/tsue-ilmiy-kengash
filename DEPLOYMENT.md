# DEPLOYMENT

> Production deploy faqat loyiha egasining tasdig‘idan keyin amalga oshiriladi.

## 1. Supabase
1. Yangi loyiha (region: Frankfurt yoki eng yaqin; ma’lumotlarni lokalizatsiya talablarini tekshiring).
2. SQL Editor yoki `supabase db push`: `supabase/migrations/0001…0010` tartib bilan.
3. `supabase/seed/0001_initial_config.sql` (bir marta).
4. Auth: email confirmation o‘chirilgan (hisoblarni admin yaratadi), parolning minimal uzunligi 12,
   “Leaked password protection” yoqilgan, signup o‘chirilgan (**Disable new user signups**).
5. Backup: Point-in-Time Recovery yoqilgan.

## 2. Muhit o‘zgaruvchilari (Vercel → Project Settings → Environment Variables)
`APP_MODE=supabase`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
`SUPABASE_SERVICE_ROLE_KEY` (faqat Production/Preview, “Sensitive”), `AUTH_INTERNAL_EMAIL_DOMAIN`,
`SUPPORT_EMAIL`, `SUPPORT_PHONE`. `DEMO_*` va `ALLOW_DEMO_IN_PRODUCTION_BUILD` qo‘yilmaydi.

Seed fayllari: `0001_initial_config.sql`, so‘ng `0002_stage_requirements.sql` (idempotent).
Ixtiyoriy: `pg_cron` bilan `select public.wf_mark_overdue();` — kuniga bir marta.

## 3. Birinchi Super Admin
```bash
npm run bootstrap:superadmin -- --username superadmin --name "F.I.Sh."
```
Parol terminalga bir marta chiqadi; birinchi kirishda almashtiriladi. Skript ikkinchi marta ishlamaydi.

## 4. Build va tekshiruv
```bash
npm run check && npm run test:e2e
```
Vercel: Framework — Next.js, Node 22+/24. Preview deploy → smoke test → Production.

## 5. Universitet serveriga o‘tish
Storage Adapter (12-bosqich) orqali S3-compatible yoki lokal ombor; Supabase self-hosted ham mumkin.
