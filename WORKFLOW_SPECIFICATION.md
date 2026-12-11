# WORKFLOW_SPECIFICATION

Workflow — **konfiguratsiya**, hardcode emas. Standart shablon (versiya 1) seed orqali yuklanadi va
“amaldagi me’yoriy hujjatlar asosida tasdiqlanishi kerak” deb belgilangan.

## Model
`workflow_templates` → `workflow_template_versions` (bitta `is_current`) → `workflow_stages`
(`code`, `stage_order`, `phase`, `mandatory`, `default_duration_days`, `responsible_role`) →
`stage_requirements` (majburiy hujjat turlari).
Har bir talabgor `applicant_workflows.template_version_id` orqali **o‘z versiyasiga** bog‘lanadi —
shablon o‘zgarsa, jarayondagi talabgorlar eski versiyada davom etadi.

## Standart 19 bosqich
| # | Kod | Bosqich | Guruh (dashboard) |
|---|---|---|---|
| 1 | REGISTRATION | Talabgorni ro‘yxatga olish | registration |
| 2 | DOCUMENT_SUBMISSION | Dastlabki hujjatlarni topshirish | registration |
| 3 | PRELIMINARY_EXPERTISE | Hujjatlarning dastlabki ekspertizasi | expertise |
| 4 | PRELIMINARY_DISCUSSION | Dastlabki ilmiy muhokama | seminar |
| 5 | SCIENTIFIC_SEMINAR | Ilmiy seminar | seminar |
| 6 | EXPERT_COMMISSION | Ekspert komissiyasi | seminar |
| 7 | COUNCIL_ACCEPTANCE | Ilmiy kengashga qabul qilish | preparation |
| 8 | OPPONENTS | Rasmiy opponentlarni tayinlash | preparation |
| 9 | LEADING_ORGANIZATION | Yetakchi tashkilotni biriktirish | preparation |
| 10 | ABSTRACT_DISTRIBUTION | Avtoreferatni tayyorlash va tarqatish | preparation |
| 11 | DEFENSE_ANNOUNCEMENT | Himoya e’lonini shakllantirish | preparation |
| 12 | REVIEWS_COLLECTION | Taqrizlarni yig‘ish | preparation |
| 13 | DEFENSE_PREPARATION | Himoyaga tayyorgarlik | preparation |
| 14 | DEFENSE | Dissertatsiya himoyasi | defense |
| 15 | VOTING_DECISION | Ovoz berish va qaror | defense |
| 16 | POST_DEFENSE_DOCS | Himoyadan keyingi hujjatlar | defense |
| 17 | OAK_SUBMISSION | OAKga hujjatlarni taqdim etish | oak |
| 18 | OAK_EXPERTISE | OAK ekspertizasi va tasdiqlash | oak |
| 19 | DIGITAL_ARCHIVE | Raqamli arxiv | archive |

## Holatlar
NOT_STARTED, DRAFT, SUBMITTED, UNDER_REVIEW, REVISION_REQUIRED, RESUBMITTED, APPROVED, REJECTED,
SCHEDULED, IN_PROGRESS, COMPLETED, OVERDUE, ARCHIVED.

## Dashboard toifalari (`features/applicants/phase.ts`, testlangan)
- **Ekspertizada / Seminarda** — joriy bosqich `phase` bo‘yicha.
- **Himoyaga tayyor** — DEFENSE_PREPARATION yakunlangan yoki DEFENSE `NOT_STARTED/SCHEDULED`.
- **Himoya qilgan** — VOTING_DECISION yakunlangan yoki undan keyingi bosqich.
- **OAK tasdig‘ini kutmoqda** — `oak` guruhida va `oak_approved=false`.
- **Progress %** = bajarilgan majburiy bosqichlar / barcha majburiy bosqichlar.

## Timeline ranglari (`components/workflow/workflow-timeline.tsx`)
Joriy — och yashil; yakunlangan — yashil ✓; kamchilik (REVISION_REQUIRED/REJECTED) — sariq; OVERDUE — qizil.

## Workflow Engine (8-bosqichda amalga oshirildi)
Bir xil qoidalar ikki joyda: `features/workflow/engine.ts` (sof TS, demo rejim) va
`supabase/migrations/0011_workflow_engine.sql` (production, triggerlar bilan majburiy).

| # | Qoida | TS | SQL |
|---|---|---|---|
| 1 | Keyingi bosqich — joriy bosqichning barcha majburiy bandlari `approved` | `planAdvance` | `wf_advance` + `wf_guard_stage_status` |
| 2 | Istisno — sabab ≥ 10 belgi, tarixda `is_exception=true` | `planAdvance` | `stage_transitions_reason_ck` |
| 3 | Bosqichni sakrab o‘tish — faqat istisno | (faqat keyingi) | `wf_guard_current_stage` |
| 4 | Ortga qaytarish — faqat oldingi bosqichga, sabab ≥ 10; oraliq bosqichlar NOT_STARTED, maqsad REVISION_REQUIRED | `planReturn` | `wf_return` + guard |
| 5 | Joriy bosqich bandi qaytarilsa (izoh ≥ 3) — bosqich REVISION_REQUIRED | `planRequirementCheck` | `wf_set_check` |
| 6 | Kelajakdagi bosqich bandini belgilab bo‘lmaydi | ✓ | ✓ |
| 7 | Qo‘lda o‘rnatiladigan holatlar: IN_PROGRESS, SUBMITTED, UNDER_REVIEW, REVISION_REQUIRED, RESUBMITTED, SCHEDULED, REJECTED. COMPLETED — faqat o‘tish orqali, OVERDUE — avtomatik | `planStageUpdate` | `wf_update_stage` |
| 8 | Mas’ul shaxs — shu kengashga biriktirilgan foydalanuvchi | DemoStore | `wf_update_stage` |
| 9 | OVERDUE — deadline < bugun (Toshkent vaqti) va bosqich faol; ko‘rinishda hisoblanadi | `effectiveStatus` | `wf_effective_status` |
| 10 | Har bir o‘tish/holat o‘zgarishi `stage_transitions` ga yoziladi, o‘zgartirib/o‘chirib bo‘lmaydi | ✓ | `trg_stage_transitions_immutable` |
| 11 | Talabgorga in-app bildirishnoma (o‘zi bajarmagan bo‘lsa) | DemoStore | `trg_wf_notify_transition` |
| 12 | OAK_DECISION bandi tasdiqlansa — “Ilmiy daraja tasdiqlangan” | ✓ | `v_applicant_overview.oak_approved` |

**REST orqali chetlab o‘tish mumkin emas:** `applicant_workflows.current_stage_id` yoki bosqich holatini COMPLETED
ga to‘g‘ridan-to‘g‘ri o‘zgartirish shu tranzaksiyada yozilgan `stage_transitions` yozuvisiz rad etiladi.

### Bosqich bandlari va muddatlar
Dastlabki konfiguratsiya: 42 ta majburiy band (`INITIAL_STAGE_REQUIREMENTS`) va har bir bosqich uchun standart
davomiylik (`default_duration_days`, 1–90 kun). SQL: `supabase/seed/0002_stage_requirements.sql`
(sinxronlik `tests/unit/workflow-seed-sync.test.ts` da tekshiriladi). **Me’yoriy hujjat asosida tasdiqlanishi kerak.**

### Muddati o‘tganlar uchun fon vazifasi (ixtiyoriy)
`select public.wf_mark_overdue();` — faqat service role. Supabase’da `pg_cron` bilan kuniga bir marta
(masalan, 00:10 Toshkent) ishga tushirish mumkin. Ko‘rinishlar busiz ham OVERDUE ni to‘g‘ri ko‘rsatadi.
