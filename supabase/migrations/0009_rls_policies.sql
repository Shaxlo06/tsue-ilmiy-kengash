-- 0009: Row Level Security — DENY BY DEFAULT.
-- 1) public sxemadagi BARCHA jadvallarda RLS yoqiladi. (FORCE ishlatilmaydi: SECURITY DEFINER
--    yordamchi funksiyalar jadval egasi sifatida RLS rekursiyasisiz ishlashi uchun.)
-- 2) Faqat quyida aniq yozilgan amallarga ruxsat beriladi. Policy yo'q => taqiqlangan.
-- 3) service_role RLS'ni chetlab o'tadi — faqat serverda, avtorizatsiyadan keyin ishlatiladi.

do $$ declare t record; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
    execute format('revoke all on public.%I from anon', t.tablename);
  end loop;
end $$;

create or replace function public.has_permission_anywhere(p_permission text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.current_assignments() a join public.role_permissions rp on rp.role = a.role and rp.permission = p_permission)
$$;

-- Ikki foydalanuvchi umumiy kengashga egami (kengash tarkibini ko'rish uchun)
create or replace function public.shares_visible_council(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.user_role_assignments a
    where a.user_id = p_user and a.is_active and a.council_id is not null and public.can_view_council(a.council_id)
  )
$$;

-- ---------- Ma'lumotnomalar ----------
create policy organizations_select on public.organizations for select to authenticated using (true);
create policy organizations_update on public.organizations for update to authenticated using (public.is_super_admin()) with check (public.is_super_admin());

create policy specialties_select on public.specialties for select to authenticated using (true);
create policy specialties_insert on public.specialties for insert to authenticated with check (public.has_permission('specialties.manage'));
create policy specialties_update on public.specialties for update to authenticated using (public.has_permission('specialties.manage')) with check (public.has_permission('specialties.manage'));

create policy roles_select on public.roles for select to authenticated using (true);
create policy permissions_select on public.permissions for select to authenticated using (true);
create policy role_permissions_select on public.role_permissions for select to authenticated using (true);

do $$ declare t text; begin
  foreach t in array array['workflow_templates','workflow_template_versions','workflow_stages','stage_requirements','document_types','system_settings'] loop
    execute format('create policy %1$s_select on public.%1$I for select to authenticated using (true)', t);
    execute format('create policy %1$s_write on public.%1$I for all to authenticated using (public.has_permission(%2$L)) with check (public.has_permission(%2$L))', t,
      case when t = 'system_settings' then 'settings.manage' else 'workflow.manage' end);
  end loop;
end $$;

create policy integration_settings_select on public.integration_settings for select to authenticated using (public.has_permission('integrations.view'));
create policy integration_settings_write on public.integration_settings for all to authenticated using (public.has_permission('settings.manage')) with check (public.has_permission('settings.manage'));

create policy document_templates_select on public.document_templates for select to authenticated using (council_id is null or public.can_view_council(council_id));
create policy document_templates_write on public.document_templates for all to authenticated using (public.has_permission('templates.manage')) with check (public.has_permission('templates.manage'));

-- ---------- Kengashlar ----------
create policy councils_select on public.councils for select to authenticated using (deleted_at is null and public.can_view_council(id));
create policy councils_insert on public.councils for insert to authenticated with check (public.has_permission('councils.manage'));
create policy councils_update on public.councils for update to authenticated using (public.has_permission('councils.manage', id)) with check (public.has_permission('councils.manage', id));

do $$ declare t text; begin
  foreach t in array array['council_specialties','council_authorizations','council_members','seminar_members'] loop
    execute format('create policy %1$s_select on public.%1$I for select to authenticated using (public.can_view_council(council_id))', t);
    execute format('create policy %1$s_write on public.%1$I for all to authenticated using (public.has_permission(''councils.manage'', council_id)) with check (public.has_permission(''councils.manage'', council_id))', t);
  end loop;
end $$;

-- ---------- Profillar va rollar ----------
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.has_permission('users.view') or public.shares_visible_council(id));
create policy profiles_update on public.profiles for update to authenticated
  using (public.has_permission('users.manage')) with check (public.has_permission('users.manage'));
-- INSERT faqat service role orqali (Auth hisobi bilan birga)

create policy ura_select on public.user_role_assignments for select to authenticated
  using (user_id = auth.uid() or public.has_permission('users.view') or (council_id is not null and public.can_view_council(council_id)));
create policy ura_insert on public.user_role_assignments for insert to authenticated with check (public.has_permission('users.manage'));
create policy ura_update on public.user_role_assignments for update to authenticated using (public.has_permission('users.manage')) with check (public.has_permission('users.manage'));

create policy supervisors_select on public.supervisors for select to authenticated using (profile_id = auth.uid() or public.has_permission_anywhere('applicants.view'));
create policy supervisors_write on public.supervisors for all to authenticated using (public.has_permission_anywhere('applicants.manage')) with check (public.has_permission_anywhere('applicants.manage'));
create policy reviewers_select on public.reviewers for select to authenticated using (profile_id = auth.uid() or public.has_permission_anywhere('applicants.view'));
create policy reviewers_write on public.reviewers for all to authenticated using (public.has_permission_anywhere('applicants.manage')) with check (public.has_permission_anywhere('applicants.manage'));

-- ---------- Talabgorga bog'liq jadvallar (applicant_id + council_id) ----------
-- Ko'rish: kengash monitoring rollari, talabgorning o'zi, biriktirilgan taqrizchi, ilmiy rahbar.
-- Yozish: faqat applicants.manage (ilmiy kotib / super admin) — o'z kengashi doirasida.
create policy applicants_select on public.applicants for select to authenticated using (deleted_at is null and public.can_view_applicant(id, council_id));
create policy applicants_write on public.applicants for all to authenticated using (public.can_manage_applicants(council_id)) with check (public.can_manage_applicants(council_id));

do $$ declare t text; begin
  foreach t in array array['dissertations','applicant_workflows','preliminary_discussions','seminars','expert_commissions','reviewer_assignments',
    'leading_organizations','reviews','abstract_distribution','defense_announcements','defenses','oak_submissions','oak_decisions',
    'degree_certificates','publications','implementation_documents','documents','calendar_events','ai_analysis_jobs'] loop
    execute format('create policy %1$s_select on public.%1$I for select to authenticated using (case when applicant_id is null then public.can_view_applicants(council_id) else public.can_view_applicant(applicant_id, council_id) end)', t);
    execute format('create policy %1$s_write on public.%1$I for all to authenticated using (public.can_manage_applicants(council_id)) with check (public.can_manage_applicants(council_id))', t);
  end loop;
end $$;

-- applicant_id ixtiyoriy bo'lgan jadvallar
do $$ declare t text; begin
  foreach t in array array['council_decisions','generated_documents'] loop
    execute format('create policy %1$s_select on public.%1$I for select to authenticated using (case when applicant_id is null then public.can_view_applicants(council_id) else public.can_view_applicant(applicant_id, council_id) end)', t);
    execute format('create policy %1$s_write on public.%1$I for all to authenticated using (public.can_manage_applicants(council_id)) with check (public.can_manage_applicants(council_id))', t);
  end loop;
end $$;

-- ---------- Ichki (child) jadvallar: faqat kengash monitoring/boshqaruv rollari ----------
-- Talabgor/taqrizchining o'z yozuvlariga kirishi tegishli kabinet bosqichlarida qo'shiladi.
do $$ declare t text; begin
  foreach t in array array['dissertation_versions','applicant_stage_statuses','stage_transitions','document_versions','document_reviews',
    'document_approvals','publication_verifications','seminar_attendance','seminar_questions','seminar_conclusions','commission_members',
    'expert_reviews','organization_reviews','review_comments','applicant_responses','defense_agenda','defense_attendance','defense_questions',
    'defense_answers','defense_transcripts','voting_sessions','voting_results','meeting_protocols','ai_analysis_results','media_recordings'] loop
    execute format('create policy %1$s_select on public.%1$I for select to authenticated using (public.can_view_applicants(council_id))', t);
    execute format('create policy %1$s_write on public.%1$I for all to authenticated using (public.can_manage_applicants(council_id)) with check (public.can_manage_applicants(council_id))', t);
  end loop;
end $$;

-- Bosqich o'tishlari: o'chirish va o'zgartirish taqiqlangan (tarix)
drop policy stage_transitions_write on public.stage_transitions;
create policy stage_transitions_insert on public.stage_transitions for insert to authenticated
  with check (public.can_manage_applicants(council_id) and created_by = auth.uid());

-- ---------- Bildirishnomalar va audit ----------
create policy notifications_select on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notifications_update on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy audit_logs_select on public.audit_logs for select to authenticated
  using (public.has_permission('audit.view') or (council_id is not null and public.has_permission('audit.view', council_id)));
-- INSERT/UPDATE/DELETE policy yo'q: faqat service role yozadi, trigger o'zgartirishni bloklaydi.
