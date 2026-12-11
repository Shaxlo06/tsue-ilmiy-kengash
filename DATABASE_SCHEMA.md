# DATABASE_SCHEMA

PostgreSQL (Supabase). Migratsiyalar `supabase/migrations/` da, tartib bilan:

| Fayl | Mazmuni |
|---|---|
| 0001_extensions_and_types | pgcrypto, citext; enumlar: `app_role`, `workflow_status` (13 holat), `degree_type`, ... |
| 0002_core | organizations, specialties, profiles, councils, council_specialties, council_authorizations, roles, permissions, role_permissions, user_role_assignments, council_members, seminar_members, supervisors |
| 0003_applicants_workflow | workflow_templates, workflow_template_versions, workflow_stages, document_types, stage_requirements, applicants, dissertations, dissertation_versions, applicant_workflows, applicant_stage_statuses, stage_transitions |
| 0004_documents_publications | documents, document_versions, document_reviews, document_approvals, publications, publication_verifications, implementation_documents, document_templates, generated_documents |
| 0005_seminars_reviews | preliminary_discussions, seminars, seminar_attendance, seminar_questions, seminar_conclusions, expert_commissions, commission_members, expert_reviews, reviewers, reviewer_assignments, leading_organizations, organization_reviews, reviews, review_comments, applicant_responses, abstract_distribution |
| 0006_defense_oak | defense_announcements, defenses, defense_agenda, defense_attendance, defense_questions, defense_answers, defense_transcripts, voting_sessions, voting_results, council_decisions, meeting_protocols, oak_submissions, oak_decisions, degree_certificates |
| 0007_system | calendar_events, notifications, ai_analysis_jobs, ai_analysis_results, media_recordings, audit_logs, system_settings, integration_settings |
| 0008_functions_views | RLS yordamchilari, `set_council_specialties`, oxirgi Super Admin himoyasi, sessiya RPC’lari, `v_default_workflow_stages`, `v_applicant_overview` |
| 0009_rls_policies | Barcha jadvallarda RLS, deny-by-default policy’lar |
| 0010_storage | Private bucketlar: documents, media, templates + storage policy’lar |
| 0011_workflow_engine | `applicant_requirement_checks`, `requirement_status`; workflow RPC’lari (`wf_register_applicant`, `wf_update_applicant`, `wf_set_check`, `wf_update_stage`, `wf_advance`, `wf_return`, `wf_mark_overdue`); himoya triggerlari; ko‘rinishlar `v_default_stage_requirements`, `v_applicant_stage_states`, `v_applicant_requirement_checks`, `v_applicant_transitions`; talabgor o‘z workflow’ini ko‘rishi uchun RLS |

Seed: `supabase/seed/0001_initial_config.sql` — TSUE, 10 rol, 16 ruxsat, 11 ixtisoslik,
5 kengash (`config_verified=false`), 19 bosqichli standart workflow (versiya 1). Demo ma’lumot emas.
`supabase/seed/0002_stage_requirements.sql` — bosqich muddatlari va 42 ta majburiy band (idempotent).

## Umumiy qoidalar
- UUID PK (`gen_random_uuid()`), `created_at`, `updated_at` (trigger), `created_by`.
- Kengashga bog‘liq jadvallarda `organization_id` + `council_id`; soft delete (`deleted_at`) asosiy obyektlarda;
  arxivlash — `archived_at`.
- Takrorlanmaslik: partial unique indekslar (`... where deleted_at is null`).

## Muhim cheklovlar (DB darajasida majburiy)
| Qoida | Mexanizm |
|---|---|
| Global rol kengashsiz, kengash roli kengash bilan | `ura_scope_ck` |
| Kengash OAK qarorisiz “tasdiqlangan” bo‘lmaydi | `councils_verified_ck` |
| Istisno bosqich o‘tishida sabab (≥10 belgi) | `stage_transitions_reason_ck` |
| Bir xonada bir vaqtda ikki himoya yo‘q | `defenses_room_overlap_ex` (btree_gist EXCLUDE) |
| Tasdiqlangan hujjatga yangi versiya yo‘q | `trg_document_versions_locked` |
| Oxirgi Super Admin bekor qilinmaydi | `trg_protect_last_super_admin` |
| Audit jurnali append-only | `trg_audit_logs_immutable` |
| Individual ovozlar saqlanmaydi | `voting_results` faqat umumlashtirilgan son |
| Fayl turi/hajmi, SHA-256 checksum | `document_versions` CHECK’lari |
| Media yozuv faqat rozilik bilan | `media_recordings.consent_recorded` CHECK |
| Bosqich faqat o‘tish yozuvi bilan o‘zgaradi; bandlarsiz yakunlanmaydi | `trg_wf_guard_current_stage`, `trg_wf_guard_stage_status` |
| O‘tishlar tarixi o‘zgarmaydi | `trg_stage_transitions_immutable` |
| Qaytarilgan band izohsiz bo‘lmaydi | `arc_returned_comment_ck` |

## Testlar
`tests/db/rls.test.ts` va `tests/db/workflow.test.ts` — barcha migratsiyalar + seed PGlite’da bajariladi;
RLS, cheklovlar va workflow qoidalari (jumladan REST orqali chetlab o‘tish urinishlari) tekshiriladi.
