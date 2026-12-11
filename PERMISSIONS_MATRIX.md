# PERMISSIONS_MATRIX

Yagona manba: `lib/auth/permissions.ts` (`ROLE_PERMISSIONS`). DB: `role_permissions` seed.
Ilovada ko‘rish: **Rollar va vakolatlar** sahifasi (`/roles`).

Doira: **G** — global (barcha kengashlar), **K** — faqat biriktirilgan kengash.

| Ruxsat | SUPER_ADMIN (G) | UNIVERSITY_ADMIN (G) | COUNCIL_CHAIR (K) | DEPUTY_CHAIR (K) | SCIENTIFIC_SECRETARY (K) | COUNCIL_MEMBER (K) | SEMINAR_MEMBER | SUPERVISOR | REVIEWER | APPLICANT |
|---|---|---|---|---|---|---|---|---|---|---|
| dashboard.view | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| councils.view | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | | | | |
| councils.manage | ✅ | | | | | | | | | |
| specialties.view | ✅ | ✅ | ✅ | ✅ | ✅ | | | | | |
| specialties.manage | ✅ | | | | | | | | | |
| users.view / users.manage | ✅ | | | | | | | | | |
| roles.view | ✅ | | | | | | | | | |
| applicants.view | ✅ | ✅ | ✅ | ✅ | ✅ | | | | | |
| applicants.manage | ✅ | | | | ✅ | | | | | |
| analytics.view | ✅ | ✅ | ✅ | | ✅ | | | | | |
| audit.view | ✅ | | ✅ (o‘z kengashi) | | | | | | | |
| integrations.view, settings.manage, workflow.manage, templates.manage | ✅ | | | | | | | | | |

## Ob’ekt darajasidagi qoidalar (RLS)
- **Talabgor**: faqat `applicants.profile_id = auth.uid()` yozuvi.
- **Opponent/taqrizchi**: faqat `reviewer_assignments` orqali biriktirilgan talabgor.
- **Ilmiy rahbar**: faqat `supervisors.profile_id = auth.uid()` bo‘lgan talabgorlar.
- **Rektor/prorektor**: umumlashtirilgan monitoring; yozish huquqi yo‘q; maxfiy ovozlar DB’da umuman saqlanmaydi.
- **Rais o‘rinbosari**: alohida sozlanadigan vakolatlar `user_role_assignments.extra_authorities` (UI — 7/10-bosqich).

## Qo‘shimcha vakolatlar (administrator sozlaydi, keyingi bosqich)
`seminar_chair`, `seminar_secretary`, `leading_org_representative`, `technical_secretary` → `extra_authorities[]`.

## O‘zgartirish tartibi
1. `lib/auth/permissions.ts` → 2. seed/migratsiya (`role_permissions`) → 3. shu jadval →
4. `tests/unit/permissions.test.ts` va `tests/db/rls.test.ts`.
