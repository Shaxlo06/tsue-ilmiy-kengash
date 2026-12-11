-- 0011: WORKFLOW ENGINE (8-bosqich). Faqat qo'shimcha (additive) migratsiya — mavjud ma'lumot o'chirilmaydi.
-- Qoidalar TS engine bilan bir xil: features/workflow/engine.ts
--   * bosqichni yakunlash (COMPLETED) — majburiy bandlar tasdiqlangan yoki istisno (sabab >= 10 belgi);
--   * joriy bosqichni o'zgartirish — faqat shu tranzaksiyada yozilgan stage_transitions yozuvi bilan;
--   * oldinga — faqat keyingi bosqichga (sakrash faqat istisno); ortga — sabab bilan;
--   * OVERDUE — deadline o'tgan faol bosqich (ko'rinishlarda hisoblanadi, cron ixtiyoriy).

create type public.requirement_status as enum ('pending', 'approved', 'returned');

-- Toshkent vaqti bo'yicha bugungi sana
create or replace function public.wf_today() returns date language sql stable as $$
  select (now() at time zone 'Asia/Tashkent')::date
$$;

create or replace function public.wf_effective_status(p_status public.workflow_status, p_deadline date)
returns public.workflow_status language sql stable as $$
  select case
    when p_deadline is not null and p_deadline < public.wf_today()
         and p_status in ('IN_PROGRESS','SUBMITTED','UNDER_REVIEW','REVISION_REQUIRED','RESUBMITTED','SCHEDULED','DRAFT')
      then 'OVERDUE'::public.workflow_status
    else p_status end
$$;

-- Bosqich bandlari bo'yicha tekshiruv natijalari
create table public.applicant_requirement_checks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  applicant_workflow_id uuid not null references public.applicant_workflows(id) on delete cascade,
  stage_requirement_id uuid not null references public.stage_requirements(id),
  status public.requirement_status not null default 'pending',
  comment text,
  checked_by uuid references public.profiles(id),
  checked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (applicant_workflow_id, stage_requirement_id),
  constraint arc_returned_comment_ck check (status <> 'returned' or char_length(coalesce(comment, '')) >= 3)
);
create trigger trg_applicant_requirement_checks_updated before update on public.applicant_requirement_checks
  for each row execute function public.set_updated_at();

-- Talabgor o'z workflow'ini ko'radi (timeline); monitoring rollari — kengash doirasida
create or replace function public.can_view_workflow(p_workflow uuid, p_council uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.can_view_applicants(p_council) or exists (
    select 1 from public.applicant_workflows aw
    where aw.id = p_workflow and public.can_view_applicant(aw.applicant_id, aw.council_id))
$$;

alter table public.applicant_requirement_checks enable row level security;
create policy arc_select on public.applicant_requirement_checks for select to authenticated
  using (public.can_view_workflow(applicant_workflow_id, council_id));
create policy arc_write on public.applicant_requirement_checks for all to authenticated
  using (public.can_manage_applicants(council_id)) with check (public.can_manage_applicants(council_id));

drop policy applicant_stage_statuses_select on public.applicant_stage_statuses;
create policy applicant_stage_statuses_select on public.applicant_stage_statuses for select to authenticated
  using (public.can_view_workflow(applicant_workflow_id, council_id));
drop policy stage_transitions_select on public.stage_transitions;
create policy stage_transitions_select on public.stage_transitions for select to authenticated
  using (public.can_view_workflow(applicant_workflow_id, council_id));

-- ---------------- Himoya triggerlari (to'g'ridan-to'g'ri REST yozuvlariga ham amal qiladi) ----------------

-- Shu tranzaksiyada (created_at = now()) yozilgan o'tish
create or replace function public.wf_transition_in_tx(p_workflow uuid, p_from uuid, p_to uuid)
returns public.stage_transitions language sql stable security definer set search_path = public as $$
  select * from public.stage_transitions
  where applicant_workflow_id = p_workflow and from_stage_id is not distinct from p_from and to_stage_id = p_to and created_at = now()
  order by is_exception desc limit 1
$$;

create or replace function public.wf_missing_requirements(p_workflow uuid, p_stage uuid) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.stage_requirements r
  left join public.applicant_requirement_checks c on c.stage_requirement_id = r.id and c.applicant_workflow_id = p_workflow
  where r.stage_id = p_stage and r.mandatory and coalesce(c.status, 'pending') <> 'approved'
$$;

-- Bosqichni yakunlash: bandlar tasdiqlangan yoki shu tranzaksiyada istisno yozilgan
create or replace function public.wf_guard_stage_status() returns trigger language plpgsql security definer set search_path = public as $$
declare t public.stage_transitions;
begin
  if new.status in ('COMPLETED','APPROVED') and old.status not in ('COMPLETED','APPROVED') then
    select * into t from public.stage_transitions
      where applicant_workflow_id = new.applicant_workflow_id and from_stage_id = new.stage_id and created_at = now()
      order by is_exception desc limit 1;
    if t.id is null then
      raise exception 'WF_TRANSITION_REQUIRED: bosqichni faqat o‘tish yozuvi bilan yakunlash mumkin' using errcode = 'P0001';
    end if;
    if not t.is_exception and public.wf_missing_requirements(new.applicant_workflow_id, new.stage_id) > 0 then
      raise exception 'WF_REQUIREMENTS_MISSING: majburiy bandlar bajarilmagan' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
create trigger trg_wf_guard_stage_status before update of status on public.applicant_stage_statuses
  for each row execute function public.wf_guard_stage_status();

-- Joriy bosqichni o'zgartirish
create or replace function public.wf_guard_current_stage() returns trigger language plpgsql security definer set search_path = public as $$
declare t public.stage_transitions; o_old int; o_new int; old_status public.workflow_status;
begin
  if new.current_stage_id is not distinct from old.current_stage_id then return new; end if;
  t := public.wf_transition_in_tx(new.id, old.current_stage_id, new.current_stage_id);
  if t.id is null then
    raise exception 'WF_TRANSITION_REQUIRED: bosqich faqat o‘tish yozuvi bilan o‘zgaradi' using errcode = 'P0001';
  end if;
  select stage_order into o_old from public.workflow_stages where id = old.current_stage_id;
  select stage_order into o_new from public.workflow_stages where id = new.current_stage_id;
  if o_new > o_old then
    select status into old_status from public.applicant_stage_statuses
      where applicant_workflow_id = new.id and stage_id = old.current_stage_id;
    if old_status not in ('COMPLETED','APPROVED') then
      raise exception 'WF_STAGE_NOT_COMPLETED: joriy bosqich yakunlanmagan' using errcode = 'P0001';
    end if;
    if not t.is_exception and exists (
      select 1 from public.workflow_stages s, public.workflow_stages a
      where a.id = old.current_stage_id and s.template_version_id = a.template_version_id
        and s.stage_order > o_old and s.stage_order < o_new) then
      raise exception 'WF_STAGE_SKIP: bosqichni o‘tkazib yuborish faqat istisno tartibida' using errcode = 'P0001';
    end if;
  elsif char_length(coalesce(trim(t.reason), '')) < 10 then
    raise exception 'WF_REASON_REQUIRED: ortga qaytarish sababi kamida 10 belgi' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger trg_wf_guard_current_stage before update of current_stage_id on public.applicant_workflows
  for each row execute function public.wf_guard_current_stage();

-- O'tish tarixi o'zgartirilmaydi va o'chirilmaydi
create or replace function public.wf_transitions_immutable() returns trigger language plpgsql as $$
begin
  raise exception 'stage_transitions — faqat qo‘shish mumkin' using errcode = 'P0001';
end $$;
create trigger trg_stage_transitions_immutable before update or delete on public.stage_transitions
  for each row execute function public.wf_transitions_immutable();

-- Talabgorga in-app bildirishnoma (o'zi bajarmagan bo'lsa)
create or replace function public.wf_notify_transition() returns trigger language plpgsql security definer set search_path = public as $$
declare a record; stage_name text;
begin
  select ap.profile_id, ap.organization_id into a
    from public.applicant_workflows aw join public.applicants ap on ap.id = aw.applicant_id
    where aw.id = new.applicant_workflow_id;
  if a.profile_id is null or a.profile_id = new.created_by then return new; end if;
  select name into stage_name from public.workflow_stages where id = new.to_stage_id;
  insert into public.notifications (organization_id, council_id, user_id, type, title, body, link, created_by)
  values (a.organization_id, new.council_id, a.profile_id, 'workflow.transition',
          case when new.to_status = 'REVISION_REQUIRED' then 'Qayta ishlash talab etiladi' else 'Jarayon bosqichi yangilandi' end,
          stage_name || coalesce(' — ' || new.reason, ''), '/dashboard', new.created_by);
  return new;
end $$;
create trigger trg_wf_notify_transition after insert on public.stage_transitions
  for each row execute function public.wf_notify_transition();

-- ---------------- RPC'lar (SECURITY INVOKER: RLS + yuqoridagi triggerlar amal qiladi) ----------------

create or replace function public.wf_workflow_of(p_applicant uuid) returns public.applicant_workflows
language plpgsql stable as $$
declare aw public.applicant_workflows;
begin
  select * into aw from public.applicant_workflows where applicant_id = p_applicant and completed_at is null;
  if aw.id is null then raise exception 'WF_NOT_FOUND: talabgor topilmadi' using errcode = 'P0002'; end if;
  if not public.can_manage_applicants(aw.council_id) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  return aw;
end $$;

create or replace function public.wf_register_applicant(
  p_council uuid, p_full_name text, p_birth_date date, p_degree public.degree_type, p_specialty uuid,
  p_title text, p_supervisor_name text, p_performing_org text, p_profile uuid default null
) returns uuid language plpgsql as $$
declare v_org uuid; v_sup uuid; v_app uuid; v_ver uuid; v_aw uuid; v_first public.workflow_stages;
begin
  if not public.can_manage_applicants(p_council) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  select organization_id into v_org from public.councils where id = p_council and archived_at is null and deleted_at is null;
  if v_org is null then raise exception 'WF_COUNCIL_NOT_FOUND: kengash topilmadi yoki arxivlangan' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.council_specialties cs where cs.council_id = p_council and cs.specialty_id = p_specialty
                 and cs.deleted_at is null and (case when p_degree = 'PHD' then cs.degree_phd else cs.degree_dsc end)) then
    raise exception 'WF_SPECIALTY_NOT_IN_COUNCIL: ixtisoslik bu kengashga (shu daraja uchun) biriktirilmagan' using errcode = 'P0001';
  end if;
  if char_length(trim(coalesce(p_full_name, ''))) < 5 or char_length(trim(coalesce(p_title, ''))) < 10 then
    raise exception 'WF_INVALID_INPUT' using errcode = 'P0001';
  end if;
  if nullif(trim(p_supervisor_name), '') is not null then
    insert into public.supervisors (organization_id, full_name, created_by) values (v_org, trim(p_supervisor_name), auth.uid()) returning id into v_sup;
  end if;
  insert into public.applicants (organization_id, council_id, profile_id, full_name, birth_date, degree_type, specialty_id, supervisor_id, performing_organization, created_by)
  values (v_org, p_council, p_profile, trim(p_full_name), p_birth_date, p_degree, p_specialty, v_sup, nullif(trim(p_performing_org), ''), auth.uid())
  returning id into v_app;
  insert into public.dissertations (organization_id, council_id, applicant_id, title, created_by)
  values (v_org, p_council, v_app, trim(p_title), auth.uid());

  select v.id into v_ver from public.workflow_templates t join public.workflow_template_versions v on v.template_id = t.id and v.is_current
  where t.organization_id = v_org and t.is_default and t.archived_at is null;
  if v_ver is null then raise exception 'WF_NO_TEMPLATE: standart workflow shabloni topilmadi' using errcode = 'P0001'; end if;
  select * into v_first from public.workflow_stages where template_version_id = v_ver order by stage_order limit 1;

  insert into public.applicant_workflows (organization_id, council_id, applicant_id, template_version_id, current_stage_id, created_by)
  values (v_org, p_council, v_app, v_ver, v_first.id, auth.uid()) returning id into v_aw;
  insert into public.applicant_stage_statuses (organization_id, council_id, applicant_workflow_id, stage_id, status, started_at, deadline, created_by)
  select v_org, p_council, v_aw, s.id,
         case when s.id = v_first.id then 'IN_PROGRESS'::public.workflow_status else 'NOT_STARTED' end,
         case when s.id = v_first.id then now() end,
         case when s.id = v_first.id then public.wf_today() + coalesce(s.default_duration_days, 30) end,
         auth.uid()
  from public.workflow_stages s where s.template_version_id = v_ver;
  insert into public.stage_transitions (organization_id, council_id, applicant_workflow_id, from_stage_id, to_stage_id, from_status, to_status, created_by)
  values (v_org, p_council, v_aw, null, v_first.id, null, 'IN_PROGRESS', auth.uid());
  return v_app;
end $$;

create or replace function public.wf_update_applicant(
  p_applicant uuid, p_full_name text, p_birth_date date, p_degree public.degree_type, p_specialty uuid,
  p_title text, p_supervisor_name text, p_performing_org text
) returns void language plpgsql as $$
declare aw public.applicant_workflows; v_sup uuid; v_org uuid;
begin
  aw := public.wf_workflow_of(p_applicant);
  if not exists (select 1 from public.council_specialties cs where cs.council_id = aw.council_id and cs.specialty_id = p_specialty
                 and cs.deleted_at is null and (case when p_degree = 'PHD' then cs.degree_phd else cs.degree_dsc end)) then
    raise exception 'WF_SPECIALTY_NOT_IN_COUNCIL: ixtisoslik bu kengashga (shu daraja uchun) biriktirilmagan' using errcode = 'P0001';
  end if;
  select supervisor_id, organization_id into v_sup, v_org from public.applicants where id = p_applicant;
  if nullif(trim(p_supervisor_name), '') is null then v_sup := null;
  elsif v_sup is null then
    insert into public.supervisors (organization_id, full_name, created_by) values (v_org, trim(p_supervisor_name), auth.uid()) returning id into v_sup;
  else
    update public.supervisors set full_name = trim(p_supervisor_name) where id = v_sup;
  end if;
  update public.applicants set full_name = trim(p_full_name), birth_date = p_birth_date, degree_type = p_degree, specialty_id = p_specialty,
         supervisor_id = v_sup, performing_organization = nullif(trim(p_performing_org), '')
   where id = p_applicant;
  update public.dissertations set title = trim(p_title) where applicant_id = p_applicant and deleted_at is null;
end $$;

create or replace function public.wf_set_check(p_applicant uuid, p_code text, p_status public.requirement_status, p_comment text)
returns void language plpgsql as $$
declare aw public.applicant_workflows; r record; cur public.workflow_stages; cur_status public.workflow_status; v_comment text := nullif(trim(p_comment), '');
begin
  aw := public.wf_workflow_of(p_applicant);
  select * into cur from public.workflow_stages where id = aw.current_stage_id;
  select sr.id, ws.id as stage_id, ws.stage_order, dt.name into r
    from public.stage_requirements sr join public.workflow_stages ws on ws.id = sr.stage_id join public.document_types dt on dt.id = sr.document_type_id
   where ws.template_version_id = aw.template_version_id and dt.code = p_code;
  if not found then raise exception 'WF_REQUIREMENT_NOT_FOUND: band topilmadi' using errcode = 'P0001'; end if;
  if r.stage_order > cur.stage_order then raise exception 'WF_FUTURE_STAGE: keyingi bosqich bandini hali belgilab bo‘lmaydi' using errcode = 'P0001'; end if;

  insert into public.applicant_requirement_checks (organization_id, council_id, applicant_workflow_id, stage_requirement_id, status, comment, checked_by, checked_at)
  values (aw.organization_id, aw.council_id, aw.id, r.id, p_status, v_comment,
          case when p_status = 'pending' then null else auth.uid() end, case when p_status = 'pending' then null else now() end)
  on conflict (applicant_workflow_id, stage_requirement_id) do update
    set status = excluded.status, comment = excluded.comment, checked_by = excluded.checked_by, checked_at = excluded.checked_at;

  -- Joriy bosqich bandi qaytarilsa — bosqich REVISION_REQUIRED
  if p_status = 'returned' and r.stage_id = cur.id then
    select status into cur_status from public.applicant_stage_statuses where applicant_workflow_id = aw.id and stage_id = cur.id;
    if cur_status not in ('REVISION_REQUIRED','COMPLETED','APPROVED') then
      insert into public.stage_transitions (organization_id, council_id, applicant_workflow_id, from_stage_id, to_stage_id, from_status, to_status, reason, created_by)
      select aw.organization_id, aw.council_id, aw.id, cur.id, cur.id, public.wf_effective_status(ss.status, ss.deadline), 'REVISION_REQUIRED', r.name || ': ' || v_comment, auth.uid()
        from public.applicant_stage_statuses ss where ss.applicant_workflow_id = aw.id and ss.stage_id = cur.id;
      update public.applicant_stage_statuses set status = 'REVISION_REQUIRED' where applicant_workflow_id = aw.id and stage_id = cur.id;
    end if;
  end if;
end $$;

create or replace function public.wf_update_stage(p_applicant uuid, p_status public.workflow_status, p_deadline date, p_responsible uuid, p_comment text)
returns void language plpgsql as $$
declare aw public.applicant_workflows; ss public.applicant_stage_statuses;
begin
  aw := public.wf_workflow_of(p_applicant);
  if p_status not in ('IN_PROGRESS','SUBMITTED','UNDER_REVIEW','REVISION_REQUIRED','RESUBMITTED','SCHEDULED','REJECTED') then
    raise exception 'WF_INVALID_STATUS: bu holatni qo‘lda o‘rnatib bo‘lmaydi' using errcode = 'P0001';
  end if;
  select * into ss from public.applicant_stage_statuses where applicant_workflow_id = aw.id and stage_id = aw.current_stage_id;
  if ss.status in ('COMPLETED','APPROVED') then raise exception 'WF_STAGE_COMPLETED: yakunlangan bosqichni o‘zgartirib bo‘lmaydi' using errcode = 'P0001'; end if;
  if p_responsible is not null and not exists (
      select 1 from public.user_role_assignments where user_id = p_responsible and council_id = aw.council_id and is_active) then
    raise exception 'WF_INVALID_RESPONSIBLE: mas’ul shaxs shu kengashga biriktirilmagan' using errcode = 'P0001';
  end if;
  if p_status <> ss.status then
    insert into public.stage_transitions (organization_id, council_id, applicant_workflow_id, from_stage_id, to_stage_id, from_status, to_status, created_by)
    values (aw.organization_id, aw.council_id, aw.id, ss.stage_id, ss.stage_id, public.wf_effective_status(ss.status, ss.deadline), p_status, auth.uid());
  end if;
  update public.applicant_stage_statuses
     set status = p_status, deadline = p_deadline, responsible_id = p_responsible, comment = nullif(trim(p_comment), '')
   where id = ss.id;
end $$;

create or replace function public.wf_advance(p_applicant uuid, p_exception boolean default false, p_reason text default null)
returns void language plpgsql as $$
declare aw public.applicant_workflows; cur public.workflow_stages; nxt public.workflow_stages; ss public.applicant_stage_statuses;
        v_reason text := nullif(trim(p_reason), '');
begin
  aw := public.wf_workflow_of(p_applicant);
  select * into cur from public.workflow_stages where id = aw.current_stage_id;
  select * into ss from public.applicant_stage_statuses where applicant_workflow_id = aw.id and stage_id = cur.id;
  if ss.status in ('COMPLETED','APPROVED') then raise exception 'WF_ALREADY_COMPLETED: jarayon yakunlangan' using errcode = 'P0001'; end if;
  if p_exception and char_length(coalesce(v_reason, '')) < 10 then
    raise exception 'WF_REASON_REQUIRED: istisno sababi kamida 10 belgi' using errcode = 'P0001';
  end if;
  if not p_exception and public.wf_missing_requirements(aw.id, cur.id) > 0 then
    raise exception 'WF_REQUIREMENTS_MISSING: majburiy bandlar bajarilmagan' using errcode = 'P0001';
  end if;
  if not p_exception and ss.status = 'REJECTED' then
    raise exception 'WF_STAGE_REJECTED: rad etilgan bosqichdan faqat istisno tartibida o‘tiladi' using errcode = 'P0001';
  end if;
  select * into nxt from public.workflow_stages where template_version_id = aw.template_version_id and stage_order > cur.stage_order order by stage_order limit 1;

  insert into public.stage_transitions (organization_id, council_id, applicant_workflow_id, from_stage_id, to_stage_id, from_status, to_status, is_exception, reason, created_by)
  values (aw.organization_id, aw.council_id, aw.id, cur.id, coalesce(nxt.id, cur.id), public.wf_effective_status(ss.status, ss.deadline),
          case when nxt.id is null then 'COMPLETED'::public.workflow_status else 'IN_PROGRESS' end, coalesce(p_exception, false), v_reason, auth.uid());
  update public.applicant_stage_statuses set status = 'COMPLETED', completed_at = now() where id = ss.id;
  if nxt.id is not null then
    update public.applicant_stage_statuses
       set status = 'IN_PROGRESS', started_at = now(), completed_at = null, deadline = public.wf_today() + coalesce(nxt.default_duration_days, 30)
     where applicant_workflow_id = aw.id and stage_id = nxt.id;
    update public.applicant_workflows set current_stage_id = nxt.id where id = aw.id;
  end if;
end $$;

create or replace function public.wf_return(p_applicant uuid, p_to_stage text, p_reason text)
returns void language plpgsql as $$
declare aw public.applicant_workflows; cur public.workflow_stages; tgt public.workflow_stages; ss public.applicant_stage_statuses;
        v_reason text := nullif(trim(p_reason), '');
begin
  aw := public.wf_workflow_of(p_applicant);
  select * into cur from public.workflow_stages where id = aw.current_stage_id;
  select * into tgt from public.workflow_stages where template_version_id = aw.template_version_id and code = p_to_stage;
  if tgt.id is null or tgt.stage_order >= cur.stage_order then
    raise exception 'WF_INVALID_TARGET: faqat oldingi bosqichga qaytarish mumkin' using errcode = 'P0001';
  end if;
  if char_length(coalesce(v_reason, '')) < 10 then raise exception 'WF_REASON_REQUIRED: qaytarish sababi kamida 10 belgi' using errcode = 'P0001'; end if;
  select * into ss from public.applicant_stage_statuses where applicant_workflow_id = aw.id and stage_id = cur.id;

  insert into public.stage_transitions (organization_id, council_id, applicant_workflow_id, from_stage_id, to_stage_id, from_status, to_status, reason, created_by)
  values (aw.organization_id, aw.council_id, aw.id, cur.id, tgt.id, public.wf_effective_status(ss.status, ss.deadline), 'REVISION_REQUIRED', v_reason, auth.uid());
  update public.applicant_stage_statuses s set status = 'NOT_STARTED', started_at = null, deadline = null, completed_at = null
    from public.workflow_stages ws
   where s.applicant_workflow_id = aw.id and ws.id = s.stage_id and ws.stage_order > tgt.stage_order and ws.stage_order <= cur.stage_order;
  update public.applicant_stage_statuses
     set status = 'REVISION_REQUIRED', started_at = now(), completed_at = null, deadline = public.wf_today() + coalesce(tgt.default_duration_days, 30)
   where applicant_workflow_id = aw.id and stage_id = tgt.id;
  update public.applicant_workflows set current_stage_id = tgt.id where id = aw.id;
end $$;

-- Ixtiyoriy: muddati o'tgan holatlarni saqlash (pg_cron, service role). Ko'rinishlar busiz ham OVERDUE ko'rsatadi.
create or replace function public.wf_mark_overdue() returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.applicant_stage_statuses s set status = 'OVERDUE'
    from public.applicant_workflows aw
   where aw.id = s.applicant_workflow_id and aw.current_stage_id = s.stage_id
     and public.wf_effective_status(s.status, s.deadline) = 'OVERDUE' and s.status <> 'OVERDUE';
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.wf_mark_overdue() from public, anon, authenticated;
grant execute on function public.wf_mark_overdue() to service_role;

-- ---------------- Ko'rinishlar ----------------

create or replace view public.v_default_workflow_stages with (security_invoker = true) as
select s.code, s.stage_order, s.name, s.phase, s.mandatory, v.id as template_version_id, s.default_duration_days
from public.workflow_templates t
join public.workflow_template_versions v on v.template_id = t.id and v.is_current
join public.workflow_stages s on s.template_version_id = v.id
where t.is_default and t.archived_at is null;

create or replace view public.v_default_stage_requirements with (security_invoker = true) as
select dt.code, s.code as stage_code, dt.name, r.mandatory
from public.workflow_templates t
join public.workflow_template_versions v on v.template_id = t.id and v.is_current
join public.workflow_stages s on s.template_version_id = v.id
join public.stage_requirements r on r.stage_id = s.id
join public.document_types dt on dt.id = r.document_type_id
where t.is_default and t.archived_at is null;

create or replace view public.v_applicant_overview with (security_invoker = true) as
select a.id, a.profile_id, a.full_name, a.degree_type, a.council_id, a.specialty_id,
       d.title as dissertation_title, sv.full_name as supervisor_name,
       coalesce(ws.code, 'REGISTRATION') as current_stage_code,
       coalesce(public.wf_effective_status(ss.status, ss.deadline), 'NOT_STARTED') as current_stage_status,
       (select min(df.scheduled_at)::date from public.defenses df where df.applicant_id = a.id and df.status <> 'ARCHIVED') as defense_date,
       exists (select 1 from public.oak_decisions od where od.applicant_id = a.id and od.outcome = 'approved')
         or exists (select 1 from public.applicant_requirement_checks c
                      join public.stage_requirements r on r.id = c.stage_requirement_id
                      join public.document_types dt on dt.id = r.document_type_id
                     where c.applicant_workflow_id = aw.id and dt.code = 'OAK_DECISION' and c.status = 'approved') as oak_approved,
       a.is_demo, a.created_at, a.updated_at,
       ss.deadline as current_stage_deadline, a.birth_date, a.performing_organization,
       (select v.version from public.workflow_template_versions v where v.id = aw.template_version_id) as template_version
from public.applicants a
left join public.dissertations d on d.applicant_id = a.id and d.deleted_at is null
left join public.supervisors sv on sv.id = a.supervisor_id
left join public.applicant_workflows aw on aw.applicant_id = a.id and aw.completed_at is null
left join public.workflow_stages ws on ws.id = aw.current_stage_id
left join public.applicant_stage_statuses ss on ss.applicant_workflow_id = aw.id and ss.stage_id = aw.current_stage_id
where a.deleted_at is null and a.archived_at is null;

create or replace view public.v_applicant_stage_states with (security_invoker = true) as
select aw.applicant_id, ws.code as stage_code, public.wf_effective_status(ss.status, ss.deadline) as status,
       ss.responsible_id, ss.started_at::date as started_at, ss.deadline, ss.completed_at::date as completed_at, ss.comment, ws.stage_order
from public.applicant_stage_statuses ss
join public.applicant_workflows aw on aw.id = ss.applicant_workflow_id and aw.completed_at is null
join public.workflow_stages ws on ws.id = ss.stage_id;

create or replace view public.v_applicant_requirement_checks with (security_invoker = true) as
select aw.applicant_id, dt.code as requirement_code, c.status, c.comment, c.checked_by, c.checked_at
from public.applicant_requirement_checks c
join public.applicant_workflows aw on aw.id = c.applicant_workflow_id and aw.completed_at is null
join public.stage_requirements r on r.id = c.stage_requirement_id
join public.document_types dt on dt.id = r.document_type_id;

create or replace view public.v_applicant_transitions with (security_invoker = true) as
select aw.applicant_id, t.id, fs.code as from_stage_code, ts.code as to_stage_code, t.from_status, t.to_status,
       t.is_exception, t.reason, t.created_by, p.full_name as created_by_name, t.created_at
from public.stage_transitions t
join public.applicant_workflows aw on aw.id = t.applicant_workflow_id
left join public.workflow_stages fs on fs.id = t.from_stage_id
join public.workflow_stages ts on ts.id = t.to_stage_id
left join public.profiles p on p.id = t.created_by;
