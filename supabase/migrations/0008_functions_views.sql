-- 0008: RLS yordamchi funksiyalari, admin RPC'lar va ko'rinishlar
-- Barcha yordamchilar SECURITY DEFINER + qat'iy search_path (RLS rekursiyasidan himoya).

create or replace function public.current_assignments()
returns table (role public.app_role, council_id uuid)
language sql stable security definer set search_path = public as $$
  select a.role, a.council_id from public.user_role_assignments a
  join public.profiles p on p.id = a.user_id
  where a.user_id = auth.uid() and a.is_active and p.status = 'active' and p.deleted_at is null
$$;

create or replace function public.is_super_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.current_assignments() where role = 'SUPER_ADMIN')
$$;

-- Ruxsat: global rol => istalgan kengash; kengash roli => faqat o'z kengashi
create or replace function public.has_permission(p_permission text, p_council uuid default null) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.current_assignments() a
    join public.role_permissions rp on rp.role = a.role and rp.permission = p_permission
    join public.roles r on r.code = a.role
    where r.is_global or (p_council is not null and a.council_id = p_council)
  )
$$;

-- Kengash ma'lumotini ko'rish: tegishli ruxsat yoki kengashdagi har qanday faol rol
create or replace function public.can_view_council(p_council uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_permission('councils.view', p_council)
      or exists (select 1 from public.current_assignments() where council_id = p_council)
$$;

-- Kengash talabgorlari ma'lumotlari (monitoring rollari)
create or replace function public.can_view_applicants(p_council uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_permission('applicants.view', p_council)
$$;

create or replace function public.can_manage_applicants(p_council uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_permission('applicants.manage', p_council)
$$;

-- Talabgor faqat o'zini ko'radi
create or replace function public.is_own_applicant(p_applicant uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.applicants where id = p_applicant and profile_id = auth.uid() and deleted_at is null)
$$;

-- Opponent/taqrizchi faqat o'ziga biriktirilgan talabgorni ko'radi
create or replace function public.is_assigned_reviewer(p_applicant uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.reviewer_assignments ra join public.reviewers r on r.id = ra.reviewer_id
    where ra.applicant_id = p_applicant and r.profile_id = auth.uid()
  )
$$;

-- Ilmiy rahbar faqat o'z talabgorlarini ko'radi
create or replace function public.is_supervisor_of(p_applicant uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.applicants a join public.supervisors s on s.id = a.supervisor_id
    where a.id = p_applicant and s.profile_id = auth.uid()
  )
$$;

create or replace function public.can_view_applicant(p_applicant uuid, p_council uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.can_view_applicants(p_council) or public.is_own_applicant(p_applicant)
      or public.is_assigned_reviewer(p_applicant) or public.is_supervisor_of(p_applicant)
$$;

-- Kengash ixtisosliklarini atomar almashtirish
create or replace function public.set_council_specialties(p_council_id uuid, p_items jsonb) returns void
language plpgsql security invoker set search_path = public as $$
declare v_org uuid;
begin
  if not public.has_permission('councils.manage', p_council_id) then
    raise exception 'Ruxsat yo‘q' using errcode = '42501';
  end if;
  select organization_id into v_org from public.councils where id = p_council_id;
  update public.council_specialties set deleted_at = now()
   where council_id = p_council_id and deleted_at is null
     and specialty_id not in (select (x->>'specialty_id')::uuid from jsonb_array_elements(p_items) x);
  insert into public.council_specialties (organization_id, council_id, specialty_id, kind, degree_phd, degree_dsc, created_by)
  select v_org, p_council_id, (x->>'specialty_id')::uuid, (x->>'kind')::public.specialty_kind, (x->>'degree_phd')::bool, (x->>'degree_dsc')::bool, auth.uid()
    from jsonb_array_elements(p_items) x
  on conflict (council_id, specialty_id) where deleted_at is null
  do update set kind = excluded.kind, degree_phd = excluded.degree_phd, degree_dsc = excluded.degree_dsc;
end $$;

-- Oxirgi faol SUPER_ADMIN rolini bekor qilishni taqiqlash
create or replace function public.protect_last_super_admin() returns trigger language plpgsql as $$
begin
  if old.role = 'SUPER_ADMIN' and old.is_active and (not new.is_active) then
    if not exists (select 1 from public.user_role_assignments where role = 'SUPER_ADMIN' and is_active and id <> old.id) then
      raise exception 'Oxirgi Super Admin rolini olib tashlab bo‘lmaydi' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger trg_protect_last_super_admin before update on public.user_role_assignments for each row execute function public.protect_last_super_admin();

-- Sessiyalarni boshqarish: faqat service_role chaqira oladi
create or replace function public.admin_revoke_user_sessions(p_user_id uuid) returns void
language sql security definer set search_path = auth, public as $$
  delete from auth.sessions where user_id = p_user_id;
$$;
create or replace function public.admin_list_user_sessions(p_user_id uuid)
returns table (id uuid, created_at timestamptz, updated_at timestamptz, user_agent text, ip text)
language sql security definer set search_path = auth, public as $$
  select s.id, s.created_at, s.updated_at, s.user_agent, host(s.ip) from auth.sessions s where s.user_id = p_user_id order by s.created_at desc limit 20;
$$;
revoke all on function public.admin_revoke_user_sessions(uuid) from public, anon, authenticated;
revoke all on function public.admin_list_user_sessions(uuid) from public, anon, authenticated;
grant execute on function public.admin_revoke_user_sessions(uuid) to service_role;
grant execute on function public.admin_list_user_sessions(uuid) to service_role;

-- Joriy (standart) workflow bosqichlari
create or replace view public.v_default_workflow_stages with (security_invoker = true) as
select s.code, s.stage_order, s.name, s.phase, s.mandatory, v.id as template_version_id
from public.workflow_templates t
join public.workflow_template_versions v on v.template_id = t.id and v.is_current
join public.workflow_stages s on s.template_version_id = v.id
where t.is_default and t.archived_at is null;

-- Talabgorlar umumiy ko'rinishi (RLS asosiy jadvallar orqali qo'llanadi)
create or replace view public.v_applicant_overview with (security_invoker = true) as
select a.id, a.profile_id, a.full_name, a.degree_type, a.council_id, a.specialty_id,
       d.title as dissertation_title, sv.full_name as supervisor_name,
       coalesce(ws.code, 'REGISTRATION') as current_stage_code,
       coalesce(ss.status, 'NOT_STARTED') as current_stage_status,
       (select min(df.scheduled_at)::date from public.defenses df where df.applicant_id = a.id and df.status <> 'ARCHIVED') as defense_date,
       exists (select 1 from public.oak_decisions od where od.applicant_id = a.id and od.outcome = 'approved') as oak_approved,
       a.is_demo, a.created_at, a.updated_at
from public.applicants a
left join public.dissertations d on d.applicant_id = a.id and d.deleted_at is null
left join public.supervisors sv on sv.id = a.supervisor_id
left join public.applicant_workflows aw on aw.applicant_id = a.id and aw.completed_at is null
left join public.workflow_stages ws on ws.id = aw.current_stage_id
left join public.applicant_stage_statuses ss on ss.applicant_workflow_id = aw.id and ss.stage_id = aw.current_stage_id
where a.deleted_at is null;
