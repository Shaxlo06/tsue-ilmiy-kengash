-- 0003: talabgorlar, dissertatsiyalar va konfiguratsiya qilinadigan workflow
-- Standart ustunlar: id, organization_id, council_id, created_at, updated_at, created_by, deleted_at

create table public.workflow_templates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  name text not null,
  degree public.degree_type, -- null = PhD va DSc uchun
  is_default boolean not null default false,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id)
);
create unique index workflow_templates_default_uq on public.workflow_templates (organization_id) where is_default and archived_at is null;

-- Har bir o'zgartirish yangi versiya; talabgor o'z versiyasiga bog'lanadi
create table public.workflow_template_versions (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.workflow_templates(id) on delete cascade,
  version int not null check (version > 0),
  normative_basis text, -- asos bo'lgan me'yoriy hujjat
  published_at timestamptz,
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id),
  unique (template_id, version)
);
create unique index wtv_current_uq on public.workflow_template_versions (template_id) where is_current;

create table public.workflow_stages (
  id uuid primary key default gen_random_uuid(),
  template_version_id uuid not null references public.workflow_template_versions(id) on delete cascade,
  code text not null check (code ~ '^[A-Z_]+$'),
  stage_order int not null check (stage_order > 0),
  name text not null,
  phase public.applicant_phase not null,
  mandatory boolean not null default true,
  default_duration_days int check (default_duration_days > 0),
  responsible_role public.app_role,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (template_version_id, code),
  unique (template_version_id, stage_order) deferrable initially deferred
);

create table public.document_types (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  code text not null,
  name text not null,
  allowed_mime text[] not null default array['application/pdf'],
  max_size_mb int not null default 50 check (max_size_mb between 1 and 5120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, code)
);

create table public.stage_requirements (
  id uuid primary key default gen_random_uuid(),
  stage_id uuid not null references public.workflow_stages(id) on delete cascade,
  document_type_id uuid not null references public.document_types(id),
  mandatory boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (stage_id, document_type_id)
);

create table public.applicants (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  profile_id uuid references public.profiles(id),
  full_name text not null,
  birth_date date,
  degree_type public.degree_type not null,
  specialty_id uuid not null references public.specialties(id),
  supervisor_id uuid references public.supervisors(id),
  performing_organization text, -- dissertatsiya bajarilgan tashkilot
  is_demo boolean not null default false,
  archived_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id)
);
create index on public.applicants (council_id) where deleted_at is null;
create unique index applicants_profile_uq on public.applicants (profile_id) where profile_id is not null and deleted_at is null;

create table public.dissertations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  applicant_id uuid not null references public.applicants(id) on delete cascade,
  title text not null,
  title_ru text,
  title_en text,
  approved_topic_date date,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id)
);
create unique index dissertations_applicant_uq on public.dissertations (applicant_id) where deleted_at is null;

create table public.dissertation_versions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  dissertation_id uuid not null references public.dissertations(id) on delete cascade,
  version int not null check (version > 0),
  document_id uuid, -- FK 0004 da qo'shiladi
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id),
  unique (dissertation_id, version)
);

create table public.applicant_workflows (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  applicant_id uuid not null references public.applicants(id) on delete cascade,
  template_version_id uuid not null references public.workflow_template_versions(id),
  current_stage_id uuid references public.workflow_stages(id),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id)
);
create unique index applicant_workflows_uq on public.applicant_workflows (applicant_id) where completed_at is null;

create table public.applicant_stage_statuses (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  applicant_workflow_id uuid not null references public.applicant_workflows(id) on delete cascade,
  stage_id uuid not null references public.workflow_stages(id),
  status public.workflow_status not null default 'NOT_STARTED',
  responsible_id uuid references public.profiles(id),
  started_at timestamptz,
  deadline date,
  completed_at timestamptz,
  comment text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id),
  unique (applicant_workflow_id, stage_id)
);
create index on public.applicant_stage_statuses (council_id, status);

-- Bosqichlar o'rtasidagi o'tishlar (istisno holatda sabab majburiy)
create table public.stage_transitions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  applicant_workflow_id uuid not null references public.applicant_workflows(id) on delete cascade,
  from_stage_id uuid references public.workflow_stages(id),
  to_stage_id uuid not null references public.workflow_stages(id),
  from_status public.workflow_status,
  to_status public.workflow_status not null,
  is_exception boolean not null default false,
  reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid not null references public.profiles(id),
  constraint stage_transitions_reason_ck check (not is_exception or char_length(coalesce(reason, '')) >= 10)
);

do $$ declare t text; begin
  foreach t in array array['workflow_templates','workflow_template_versions','workflow_stages','document_types','stage_requirements','applicants','dissertations','dissertation_versions','applicant_workflows','applicant_stage_statuses','stage_transitions'] loop
    execute format('create trigger trg_%1$s_updated before update on public.%1$I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;
