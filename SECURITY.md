# SECURITY

## Amalga oshirilgan
| Talab | Qanday |
|---|---|
| Ochiq ro‘yxatdan o‘tish yo‘q | Faqat `users.manage` ega admin hisob yaratadi |
| Vaqtinchalik parol | `crypto.randomInt`, 18 belgi (min 16), 4 toifa; faqat bir marta ko‘rsatiladi; saqlanmaydi |
| Birinchi kirishda parolni o‘zgartirish | `must_change_password` — barcha sahifalar `/change-password` ga yo‘naltiradi, server action’lar ham bloklanadi |
| Admin parolni ko‘ra olmaydi | Supabase Auth bcrypt / demo’da scrypt xesh; faqat tiklash mumkin |
| Parol siyosati | ≥12 belgi, katta/kichik harf, raqam, maxsus belgi |
| Rate limiting | Login: IP bo‘yicha 30/10 daq, login bo‘yicha 10/10 daq; parol almashtirish 10/10 daq |
| Hisobni bloklash | 5 xato urinish → 15 daqiqa; admin “Blokdan chiqarish” |
| Username enumeration’ga qarshi | Bir xil xato matni; hisob holati faqat to‘g‘ri paroldan keyin; soxta xesh tekshiruvi |
| Sessiyalar | httpOnly, SameSite=Lax, prod’da Secure; sessiyalarni bekor qilish; parol tiklash/bloklashda avtomatik |
| Server-side avtorizatsiya | `requirePermission` har bir action’da; rad etish `authz.denied` audit yozuvi |
| RLS | Barcha jadvallarda, deny-by-default; `tests/db/rls.test.ts` |
| CSRF | Next.js Server Actions Origin/Host tekshiruvi + SameSite cookie |
| XSS | React escaping; `dangerouslySetInnerHTML` faqat statik mavzu skriptida |
| SQL injection | Parametrlangan so‘rovlar (supabase-js / PostgREST); `ilike` filtrlari tozalanadi |
| Input validation | Zod — barcha action’larda server tomonida |
| Xavfsizlik sarlavhalari | HSTS, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy (`next.config.ts`) |
| Private Storage | Barcha bucketlar `public=false`, MIME va hajm cheklovlari |
| Service Role Key | Faqat `lib/supabase/admin.ts` (`server-only`); `NEXT_PUBLIC_` emas |
| Audit | Append-only (trigger), parol/kalit/ovoz yozilmaydi |
| Demo ajratilgan | `NODE_ENV=production` va `VERCEL_ENV=production` da demo rejim xato beradi |
| Sirlar | `.env*` gitignore’da; `integration_settings` jadvali sir saqlamaydi |

## Keyingi bosqichlarda (ochiq)
- **2FA (TOTP)** — Supabase MFA (`profiles.mfa_enabled`) — 24-bosqich.
- **Ko‘p instansli rate limiting** — hozir xotirada (bitta instans). Production: Vercel Firewall / Upstash Redis.
- **Signed URL** (muddati 60–300 s) va fayl validatsiyasi, malware skanerlash integratsiyasi — 12-bosqich.
- **CSP** sarlavhasi (nonce bilan) — 24-bosqich.
- **Backup/Recovery, data retention** — Supabase PITR + retention siyosati (DEPLOYMENT.md).
- **AI ga ma’lumot yuborish** — `ai_analysis_jobs.data_processing_approved_by` majburiy (21-bosqich).
- Supabase rejimida “Meni eslab qolish” cookie muddati Supabase sozlamasiga bog‘liq (demo’da to‘liq ishlaydi).

## Zaiflik haqida xabar berish
Universitet AT bo‘limiga yopiq kanal orqali; ochiq issue sifatida emas.
