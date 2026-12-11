-- Dastlabki konfiguratsiya (master prompt §4, §5, §11). Demo ma'lumot EMAS.
-- Kengashlar config_verified=false holatida: OAK qarorlari asosida admin tasdiqlaydi.
-- Manba: features/councils/initial-config.ts va lib/auth/permissions.ts bilan mos.
begin;

insert into public.organizations (name, short_name)
values ('Toshkent davlat iqtisodiyot universiteti', 'TSUE') on conflict (short_name) do nothing;

insert into public.roles (code, name_uz, is_global) values
  ('SUPER_ADMIN','Super Admin',true), ('UNIVERSITY_ADMIN','Rektor / Prorektor',true),
  ('COUNCIL_CHAIR','Ilmiy kengash raisi',false), ('DEPUTY_CHAIR','Rais o‘rinbosari',false),
  ('SCIENTIFIC_SECRETARY','Ilmiy kotib',false), ('COUNCIL_MEMBER','Ilmiy kengash a’zosi',false),
  ('SEMINAR_MEMBER','Ilmiy seminar a’zosi',false), ('SUPERVISOR','Ilmiy rahbar / maslahatchi',false),
  ('REVIEWER','Opponent / taqrizchi',false), ('APPLICANT','Talabgor',false)
on conflict (code) do nothing;

insert into public.permissions (code, description) values
  ('dashboard.view','Bosh sahifa'), ('councils.view','Kengashlarni ko‘rish'), ('councils.manage','Kengashlarni boshqarish'),
  ('specialties.view','Ixtisosliklarni ko‘rish'), ('specialties.manage','Ixtisosliklarni boshqarish'),
  ('users.view','Foydalanuvchilarni ko‘rish'), ('users.manage','Foydalanuvchilarni boshqarish'), ('roles.view','Rollar matritsasi'),
  ('applicants.view','Talabgorlarni ko‘rish'), ('applicants.manage','Talabgorlarni boshqarish'), ('analytics.view','Analitika'),
  ('audit.view','Audit jurnali'), ('integrations.view','Integratsiyalar'), ('settings.manage','Tizim sozlamalari'),
  ('workflow.manage','Workflow shablonlari'), ('templates.manage','Hujjat shablonlari')
on conflict (code) do nothing;

insert into public.role_permissions (role, permission)
select 'SUPER_ADMIN'::public.app_role, code from public.permissions
union all select 'UNIVERSITY_ADMIN'::public.app_role, unnest(array['dashboard.view','councils.view','specialties.view','applicants.view','analytics.view'])
union all select 'COUNCIL_CHAIR'::public.app_role, unnest(array['dashboard.view','councils.view','specialties.view','applicants.view','analytics.view','audit.view'])
union all select 'DEPUTY_CHAIR'::public.app_role, unnest(array['dashboard.view','councils.view','specialties.view','applicants.view'])
union all select 'SCIENTIFIC_SECRETARY'::public.app_role, unnest(array['dashboard.view','councils.view','specialties.view','applicants.view','applicants.manage','analytics.view'])
union all select 'COUNCIL_MEMBER'::public.app_role, unnest(array['dashboard.view','councils.view'])
union all select r, 'dashboard.view' from unnest(array['SEMINAR_MEMBER','SUPERVISOR','REVIEWER','APPLICANT']::public.app_role[]) r
on conflict do nothing;

with org as (select id from public.organizations where short_name = 'TSUE')
insert into public.specialties (organization_id, code, name)
select org.id, v.code, v.name from org, (values
  ('08.00.01','Iqtisodiyot nazariyasi'), ('08.00.02','Makroiqtisodiyot'), ('08.00.03','Sanoat iqtisodiyoti'),
  ('08.00.06','Ekonometrika va statistika'), ('08.00.07','Moliya, pul muomalasi va kredit'),
  ('08.00.08','Buxgalteriya hisobi, iqtisodiy tahlil va audit'), ('08.00.11','Marketing'), ('08.00.12','Mintaqaviy iqtisodiyot'),
  ('08.00.13','Menejment'), ('08.00.15','Tadbirkorlik va kichik biznes iqtisodiyoti'),
  ('08.00.16','Raqamli iqtisodiyot va xalqaro raqamli integratsiya')
) v(code, name)
on conflict do nothing;

with org as (select id from public.organizations where short_name = 'TSUE')
insert into public.councils (organization_id, number, code, name)
select org.id, v.n, v.code, 'Ilmiy kengash №' || v.n from org, (values
  (1,'DSc.03/2025.27.12.I.23.01'), (2,'DSc.03/2025.27.12.I.23.02'), (3,'DSc.03/2025.27.12.I.23.03'),
  (4,'DSc.03/2025.27.12.I.23.04'), (5,'DSc.03/2025.27.12.I.23.05')
) v(n, code)
on conflict do nothing;

insert into public.council_specialties (organization_id, council_id, specialty_id)
select c.organization_id, c.id, s.id
from (values
  ('DSc.03/2025.27.12.I.23.01','08.00.07'), ('DSc.03/2025.27.12.I.23.01','08.00.08'),
  ('DSc.03/2025.27.12.I.23.02','08.00.01'), ('DSc.03/2025.27.12.I.23.02','08.00.02'), ('DSc.03/2025.27.12.I.23.02','08.00.06'),
  ('DSc.03/2025.27.12.I.23.03','08.00.03'), ('DSc.03/2025.27.12.I.23.03','08.00.12'), ('DSc.03/2025.27.12.I.23.03','08.00.16'),
  ('DSc.03/2025.27.12.I.23.04','08.00.11'), ('DSc.03/2025.27.12.I.23.04','08.00.13'), ('DSc.03/2025.27.12.I.23.04','08.00.15'),
  ('DSc.03/2025.27.12.I.23.05','08.00.07'), ('DSc.03/2025.27.12.I.23.05','08.00.08')
) m(council_code, spec_code)
join public.councils c on c.code = m.council_code
join public.specialties s on s.code = m.spec_code and s.organization_id = c.organization_id
on conflict do nothing;

-- Standart workflow shabloni (versiya 1). Super Admin yangi versiya yaratib o'zgartiradi.
with org as (select id from public.organizations where short_name = 'TSUE'),
tpl as (
  insert into public.workflow_templates (organization_id, name, is_default)
  select id, 'PhD/DSc himoyasi — standart shablon', true from org returning id
),
ver as (
  insert into public.workflow_template_versions (template_id, version, normative_basis, published_at, is_current)
  select id, 1, 'Dastlabki shablon — amaldagi me’yoriy hujjatlar asosida tasdiqlanishi kerak', now(), true from tpl returning id
)
insert into public.workflow_stages (template_version_id, code, stage_order, name, phase)
select ver.id, s.code, s.ord, s.name, s.phase::public.applicant_phase from ver, (values
  ('REGISTRATION',1,'Talabgorni ro‘yxatga olish','registration'),
  ('DOCUMENT_SUBMISSION',2,'Dastlabki hujjatlarni topshirish','registration'),
  ('PRELIMINARY_EXPERTISE',3,'Hujjatlarning dastlabki ekspertizasi','expertise'),
  ('PRELIMINARY_DISCUSSION',4,'Dastlabki ilmiy muhokama','seminar'),
  ('SCIENTIFIC_SEMINAR',5,'Ilmiy seminar','seminar'),
  ('EXPERT_COMMISSION',6,'Ekspert komissiyasi','seminar'),
  ('COUNCIL_ACCEPTANCE',7,'Ilmiy kengashga qabul qilish','preparation'),
  ('OPPONENTS',8,'Rasmiy opponentlarni tayinlash','preparation'),
  ('LEADING_ORGANIZATION',9,'Yetakchi tashkilotni biriktirish','preparation'),
  ('ABSTRACT_DISTRIBUTION',10,'Avtoreferatni tayyorlash va tarqatish','preparation'),
  ('DEFENSE_ANNOUNCEMENT',11,'Himoya e’lonini shakllantirish','preparation'),
  ('REVIEWS_COLLECTION',12,'Taqrizlarni yig‘ish','preparation'),
  ('DEFENSE_PREPARATION',13,'Himoyaga tayyorgarlik','preparation'),
  ('DEFENSE',14,'Dissertatsiya himoyasi','defense'),
  ('VOTING_DECISION',15,'Ovoz berish va qaror','defense'),
  ('POST_DEFENSE_DOCS',16,'Himoyadan keyingi hujjatlar','defense'),
  ('OAK_SUBMISSION',17,'OAKga hujjatlarni taqdim etish','oak'),
  ('OAK_EXPERTISE',18,'OAK ekspertizasi va tasdiqlash','oak'),
  ('DIGITAL_ARCHIVE',19,'Raqamli arxiv','archive')
) s(code, ord, name, phase);

commit;
