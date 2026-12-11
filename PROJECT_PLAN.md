# PROJECT_PLAN — TSUE Ilmiy Kengash

Maqsad: ilmiy kengashlar (hozircha 5 ta, soni cheklanmagan) faoliyatini yagona platformada
birlashtirish va PhD/DSc himoyasining to‘liq hayotiy siklini (19 bosqich) avtomatlashtirish.

## Bosqichlar (master prompt §33)

| # | Bosqich | Holat |
|---|---|---|
| 1 | Loyiha initsializatsiyasi va arxitektura | ✅ |
| 2 | Design System va Layout | ✅ |
| 3 | DB sxemasi va migratsiyalar | ✅ (70+ jadval, RLS, storage) |
| 4 | Autentifikatsiya va avtorizatsiya | ✅ (2FA — 24-bosqichda) |
| 5 | Super Admin dashboard | ✅ |
| 6 | Ko‘p kengashli boshqaruv | ✅ |
| 7 | Foydalanuvchilar va ruxsatlar | ✅ (qo‘shimcha vakolatlar UI — keyin) |
| 8 | Ilmiy kotib kabineti | ✅ (ro‘yxatga olish, bosqich paneli, checklist, o‘tishlar, diqqat bloki) |
| 9 | Talabgor kabineti | ⏳ (timeline + joriy bandlar tayyor; hujjat yuklash — 12) |
| 10 | Qolgan rol kabinetlari | ⏳ |
| 11 | Workflow Engine (bosqich o‘tishlari, istisnolar) | ✅ (8-bosqich bilan birga; shablon tahrirlovchi UI — keyin) |
| 12 | Hujjatlar boshqaruvi (Storage Adapter, signed URL) | ⏳ (DB + bucketlar tayyor) |
| 13 | Ilmiy nashrlar | ⏳ |
| 14 | Seminar va ekspert komissiyasi | ⏳ |
| 15 | Opponentlar va yetakchi tashkilot | ⏳ |
| 16 | Himoya va Live Defense Mode | ⏳ |
| 17 | Hujjatlar generatori (DOCX/PDF) | ⏳ |
| 18 | OAK va raqamli arxiv | ⏳ |
| 19 | Taqvim va bildirishnomalar (Realtime, Email, Telegram) | ⏳ (in-app tayyor) |
| 20 | Analitika (Excel/PDF eksport) | ⏳ |
| 21 | AI yordamchi va AI tahlil | ⏳ (tasdiq talab qilinadi — pullik API) |
| 22 | Audio/video analitika | ⏳ |
| 23 | Tashqi integratsiyalar | ⏳ (reyestr tayyor, barchasi Not Configured) |
| 24 | Xavfsizlik auditi, 2FA, testlar | ⏳ |
| 25 | Production deploy | ⏳ (tasdiq talab qilinadi) |

## Keyingi bosqich (12 — Hujjatlar boshqaruvi) uchun tayyorgarlik
- Checklist bandlari `document_types` ga bog‘langan: fayl yuklanganda band “approved” emas, “tekshiruvda” bo‘ladi,
  kotib tasdiqlaydi — `wf_set_check` o‘zgarmaydi.
- Storage Adapter, signed URL, versiyalash (`document_versions`), fayl turi/hajm validatsiyasi.

## Foydalanuvchidan kutilayotgan ma’lumotlar
- Supabase loyihasi (URL, anon key, service role key) — production rejim uchun.
- TSUE rasmiy logotipi va asl yashil geometrik rasm (hozir SVG o‘rinbosarlar).
- OAK qarorlari (raqam/sana) — kengash konfiguratsiyasini tasdiqlash uchun.
- Amaldagi me’yoriy hujjat — workflow shablonini tasdiqlash uchun.
