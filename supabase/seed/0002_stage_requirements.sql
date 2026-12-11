-- Bosqichlarning standart davomiyligi va majburiy bandlari (8-bosqich).
-- Manba: features/councils/initial-config.ts (INITIAL_WORKFLOW_STAGES, INITIAL_STAGE_REQUIREMENTS).
-- Sinxronlik tests/unit/workflow-seed-sync.test.ts da tekshiriladi. Qayta ishga tushirish xavfsiz (idempotent).

update public.workflow_stages s set default_duration_days = d.days
from (values
  ('REGISTRATION', 7),
  ('DOCUMENT_SUBMISSION', 14),
  ('PRELIMINARY_EXPERTISE', 30),
  ('PRELIMINARY_DISCUSSION', 21),
  ('SCIENTIFIC_SEMINAR', 30),
  ('EXPERT_COMMISSION', 30),
  ('COUNCIL_ACCEPTANCE', 14),
  ('OPPONENTS', 14),
  ('LEADING_ORGANIZATION', 30),
  ('ABSTRACT_DISTRIBUTION', 30),
  ('DEFENSE_ANNOUNCEMENT', 7),
  ('REVIEWS_COLLECTION', 30),
  ('DEFENSE_PREPARATION', 14),
  ('DEFENSE', 7),
  ('VOTING_DECISION', 1),
  ('POST_DEFENSE_DOCS', 14),
  ('OAK_SUBMISSION', 30),
  ('OAK_EXPERTISE', 90),
  ('DIGITAL_ARCHIVE', 30)
) d(code, days), public.workflow_template_versions v, public.workflow_templates t
where s.code = d.code and s.template_version_id = v.id and v.is_current and v.template_id = t.id and t.is_default and s.default_duration_days is null;

insert into public.document_types (organization_id, code, name)
select o.id, r.code, r.name from public.organizations o, (values
  ('PERSONAL_DATA', 'Shaxsiy ma’lumotlar kiritildi'),
  ('SUPERVISOR_ASSIGNED', 'Ilmiy rahbar (maslahatchi) biriktirildi'),
  ('APPLICATION', 'Ariza'),
  ('PERSONAL_RECORD', 'Shaxsiy ma’lumotnoma'),
  ('CV', 'Tarjimayi hol'),
  ('DIPLOMAS', 'Diplomlar'),
  ('EXAM_DOCS', 'Tegishli imtihon hujjatlari'),
  ('PUBLICATIONS_LIST', 'Ilmiy ishlar ro‘yxati'),
  ('DISSERTATION', 'Dissertatsiya'),
  ('ABSTRACT', 'Avtoreferat'),
  ('IMPLEMENTATION_DOCS', 'Joriy etish hujjatlari'),
  ('ORG_CONCLUSION', 'Tegishli tashkilot xulosasi'),
  ('ANTIPLAGIARISM', 'Antiplagiat natijasi kiritildi'),
  ('EXPERTISE_CONCLUSION', 'Dastlabki ekspertiza xulosasi'),
  ('DISCUSSION_PROTOCOL', 'Muhokama bayonnomasi'),
  ('SEMINAR_PROTOCOL', 'Seminar bayonnomasi'),
  ('SEMINAR_CONCLUSION', 'Seminar xulosasi (tavsiya etildi)'),
  ('COMMISSION_CONCLUSION', 'Ekspert komissiyasining yakuniy xulosasi'),
  ('ACCEPTANCE_DECISION', 'Qabul qilish to‘g‘risidagi qaror'),
  ('ACCEPTANCE_PROTOCOL', 'Kengash majlisi bayonnomasi'),
  ('OPPONENT_CONSENTS', 'Opponentlar roziligi'),
  ('COI_DECLARATIONS', 'Manfaatlar to‘qnashuvi deklaratsiyalari'),
  ('REFERRAL_LETTER', 'Rasmiy yo‘llanma xati'),
  ('LEADING_ORG_REVIEW', 'Yetakchi tashkilot xulosasi'),
  ('FINAL_ABSTRACT', 'Avtoreferatning yakuniy versiyasi'),
  ('DISTRIBUTION_LIST', 'Tarqatish ro‘yxati va yetkazilganlik tasdig‘i'),
  ('ANNOUNCEMENT', 'Himoya e’loni tasdiqlandi'),
  ('OAK_ANNOUNCEMENT', 'OAK e’loni havolasi kiritildi'),
  ('OPPONENT_REVIEWS', 'Rasmiy opponentlar taqrizlari'),
  ('ABSTRACT_REVIEWS', 'Avtoreferatga taqrizlar'),
  ('FINAL_CHECKLIST', 'Hujjatlarning yakuniy checklisti'),
  ('AGENDA', 'Majlis kun tartibi'),
  ('ATTENDANCE', 'Davomat va kvorum qayd etildi'),
  ('DEFENSE_PROTOCOL', 'Himoya bayonnomasi'),
  ('COUNTING_PROTOCOL', 'Hisob komissiyasi bayonnomasi'),
  ('COUNCIL_DECISION', 'Ilmiy kengash qarori'),
  ('TRANSCRIPT', 'Stenogramma'),
  ('ATTESTATION_DOCS', 'Attestatsiya hujjatlari'),
  ('OAK_PACKAGE', 'OAK hujjatlar paketi shakllantirildi'),
  ('OAK_LETTER', 'Chiqish xati raqami qayd etildi'),
  ('OAK_DECISION', 'OAK qarori (ilmiy daraja tasdiqlandi) kiritildi'),
  ('ARCHIVE_PACKAGE', 'Yakuniy hujjatlar paketi arxivlandi')
) r(code, name) where o.short_name = 'TSUE'
on conflict (organization_id, code) do nothing;

insert into public.stage_requirements (stage_id, document_type_id, mandatory)
select s.id, dt.id, true from (values
  ('REGISTRATION', 'PERSONAL_DATA'),
  ('REGISTRATION', 'SUPERVISOR_ASSIGNED'),
  ('DOCUMENT_SUBMISSION', 'APPLICATION'),
  ('DOCUMENT_SUBMISSION', 'PERSONAL_RECORD'),
  ('DOCUMENT_SUBMISSION', 'CV'),
  ('DOCUMENT_SUBMISSION', 'DIPLOMAS'),
  ('DOCUMENT_SUBMISSION', 'EXAM_DOCS'),
  ('DOCUMENT_SUBMISSION', 'PUBLICATIONS_LIST'),
  ('DOCUMENT_SUBMISSION', 'DISSERTATION'),
  ('DOCUMENT_SUBMISSION', 'ABSTRACT'),
  ('DOCUMENT_SUBMISSION', 'IMPLEMENTATION_DOCS'),
  ('DOCUMENT_SUBMISSION', 'ORG_CONCLUSION'),
  ('PRELIMINARY_EXPERTISE', 'ANTIPLAGIARISM'),
  ('PRELIMINARY_EXPERTISE', 'EXPERTISE_CONCLUSION'),
  ('PRELIMINARY_DISCUSSION', 'DISCUSSION_PROTOCOL'),
  ('SCIENTIFIC_SEMINAR', 'SEMINAR_PROTOCOL'),
  ('SCIENTIFIC_SEMINAR', 'SEMINAR_CONCLUSION'),
  ('EXPERT_COMMISSION', 'COMMISSION_CONCLUSION'),
  ('COUNCIL_ACCEPTANCE', 'ACCEPTANCE_DECISION'),
  ('COUNCIL_ACCEPTANCE', 'ACCEPTANCE_PROTOCOL'),
  ('OPPONENTS', 'OPPONENT_CONSENTS'),
  ('OPPONENTS', 'COI_DECLARATIONS'),
  ('LEADING_ORGANIZATION', 'REFERRAL_LETTER'),
  ('LEADING_ORGANIZATION', 'LEADING_ORG_REVIEW'),
  ('ABSTRACT_DISTRIBUTION', 'FINAL_ABSTRACT'),
  ('ABSTRACT_DISTRIBUTION', 'DISTRIBUTION_LIST'),
  ('DEFENSE_ANNOUNCEMENT', 'ANNOUNCEMENT'),
  ('DEFENSE_ANNOUNCEMENT', 'OAK_ANNOUNCEMENT'),
  ('REVIEWS_COLLECTION', 'OPPONENT_REVIEWS'),
  ('REVIEWS_COLLECTION', 'ABSTRACT_REVIEWS'),
  ('DEFENSE_PREPARATION', 'FINAL_CHECKLIST'),
  ('DEFENSE_PREPARATION', 'AGENDA'),
  ('DEFENSE', 'ATTENDANCE'),
  ('DEFENSE', 'DEFENSE_PROTOCOL'),
  ('VOTING_DECISION', 'COUNTING_PROTOCOL'),
  ('VOTING_DECISION', 'COUNCIL_DECISION'),
  ('POST_DEFENSE_DOCS', 'TRANSCRIPT'),
  ('POST_DEFENSE_DOCS', 'ATTESTATION_DOCS'),
  ('OAK_SUBMISSION', 'OAK_PACKAGE'),
  ('OAK_SUBMISSION', 'OAK_LETTER'),
  ('OAK_EXPERTISE', 'OAK_DECISION'),
  ('DIGITAL_ARCHIVE', 'ARCHIVE_PACKAGE')
) m(stage_code, code)
join public.workflow_templates t on t.is_default and t.archived_at is null
join public.organizations o on o.id = t.organization_id and o.short_name = 'TSUE'
join public.workflow_template_versions v on v.template_id = t.id and v.is_current
join public.workflow_stages s on s.template_version_id = v.id and s.code = m.stage_code
join public.document_types dt on dt.organization_id = o.id and dt.code = m.code
on conflict (stage_id, document_type_id) do nothing;
