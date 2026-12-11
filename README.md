# TSUE Ilmiy Kengash

Toshkent davlat iqtisodiyot universiteti huzuridagi ilmiy darajalar beruvchi ilmiy kengashlar
faoliyatini raqamli boshqarish va real vaqt rejimida monitoring qilish platformasi.

## Tez boshlash (lokal demo)

```bash
npm install
npm run dev            # http://localhost:3000
```

Supabase sozlanmagan bo‘lsa, ilova **lokal DEMO rejimda** ishlaydi:
- ma’lumotlar `.demo-data/db.json` da (gitignore), barcha yozuvlar `DEMO` belgili;
- demo hisoblar va tasodifiy parollar: `.demo-data/credentials.txt` (login sahifasi ochilganda yaratiladi);
- demo rejim `NODE_ENV=production` va Vercel production’da **bloklangan**.

Demo bazani qayta yaratish: `npm run demo:reset`.

## Production (Supabase)

1. `.env.example` → `.env.local`, Supabase qiymatlarini kiriting (`APP_MODE=supabase`).
2. `supabase/migrations/*.sql` ni tartib bilan, so‘ng `supabase/seed/0001_initial_config.sql` ni bajaring.
3. Birinchi Super Admin: `npm run bootstrap:superadmin -- --username superadmin --name "F.I.Sh."`
4. Batafsil: [DEPLOYMENT.md](DEPLOYMENT.md).

## Tekshiruvlar

| Buyruq | Nima qiladi |
|---|---|
| `npm run lint` | ESLint |
| `npm run typecheck` | Next route tiplari + `tsc` |
| `npm run test` | Unit + DB (RLS) testlari — migratsiyalar PGlite’da haqiqatan bajariladi |
| `npm run test:e2e` | Playwright E2E (demo rejim, port 3100) |
| `npm run check` | lint + typecheck + test + build |

## Hujjatlar
[PROJECT_PLAN](PROJECT_PLAN.md) · [ARCHITECTURE](ARCHITECTURE.md) · [DATABASE_SCHEMA](DATABASE_SCHEMA.md) ·
[PERMISSIONS_MATRIX](PERMISSIONS_MATRIX.md) · [WORKFLOW_SPECIFICATION](WORKFLOW_SPECIFICATION.md) ·
[SECURITY](SECURITY.md) · [DEPLOYMENT](DEPLOYMENT.md) · [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md)
