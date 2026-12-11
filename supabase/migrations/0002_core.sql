-- 0002: tashkilot, kengashlar, ixtisosliklar, profillar, rollar
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  short_name text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.specialties (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  code text not null check (code ~ '^\d{2}\.\d{2}\.\d{2}$'),
  name text not null check (char_length(name) between 3 and 200),
  archived_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid
);
create unique index specialties_code_uq on public.specialties (organization_id, code) where deleted_at is null;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  organization_id uuid not null references public.organizations(id),
  username citext not null check (username ~ '^[a-z][a-z0-9]*(\.[a-z0-9]+)*$'),
  auth_email citext not null,
  full_name text not null check (char_length(full_name) between 3 and 200),
  email citext,
  phone text,
  academic_degree text,
  academic_title text,
  position text,
  status public.account_status not null default 'active',
  must_change_password boolean not null default true,
  failed_attempts int not null default 0 check (failed_attempts >= 0),
  locked_until timestamptz,
  last_login_at timestamptz,
  preferred_locale text not null default 'uz' check (preferred_locale in ('uz','ru','en')),
  mfa_enabled boolean not null default false,
  is_demo boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid
);
create unique index profiles_username_uq on public.profiles (username);
create unique index profiles_email_uq on public.profiles (email) where email is not null;

create table public.councils (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  number int not null check (number between 1 and 999),
  code text not null check (code ~ '^[A-Za-z0-9./\-]+$'),
  name text not null,
  oak_decision_number text,
  oak_decision_date date,
  term_start date,
  term_end date,
  chair_id uuid references public.profiles(id),
  deputy_chair_id uuid references public.profiles(id),
  secretary_id uuid references public.profiles(id),
  is_one_time boolean not null default false,
  degree_phd boolean not null default true,
  degree_dsc boolean not null default true,
  config_verified boolean not null default false,
  is_demo boolean not null default false,
  archived_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id),
  constraint councils_degree_ck check (degree_phd or degree_dsc),
  constraint councils_term_ck check (term_start is null or term_end is null or term_start <= term_end),
  constraint councils_verified_ck check (not config_verified or (oak_decision_number is not null and oak_decision_date is not null))
);
create unique index councils_code_uq on public.councils (organization_id, lower(code)) where deleted_at is null;

create table public.council_specialties (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id) on delete cascade,
  specialty_id uuid not null references public.specialties(id),
  kind public.specialty_kind not null default 'permanent',
  degree_phd boolean not null default true,
  degree_dsc boolean not null default true,
  valid_until date, -- bir martalik ixtisosliklar uchun
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  check (degree_phd or degree_dsc)
);
create unique index council_specialties_uq on public.council_specialties (council_id, specialty_id) where deleted_at is null;
create index on public.council_specialties (specialty_id);

-- OAK vakolatlari tarixi (qaror bo'yicha PhD/DSc vakolati)
create table public.council_authorizations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id) on delete cascade,
  degree public.degree_type not null,
  oak_decision_number text not null,
  oak_decision_date date not null,
  valid_from date not null,
  valid_to date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id)
);
create index on public.council_authorizations (council_id);

create table public.roles (
  code public.app_role primary key,
  name_uz text not null,
  is_global boolean not null default false
);

create table public.permissions (
  code text primary key check (code ~ '^[a-z_]+\.[a-z_]+$'),
  description text not null
);

create table public.role_permissions (
  role public.app_role not null references public.roles(code),
  permission text not null references public.permissions(code),
  primary key (role, permission)
);

create table public.user_role_assignments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.app_role not null references public.roles(code),
  council_id uuid references public.councils(id),
  extra_authorities text[] not null default '{}', -- seminar raisi, texnik kotib va h.k.
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id),
  constraint ura_scope_ck check (
    (role in ('SUPER_ADMIN','UNIVERSITY_ADMIN') and council_id is null)
    or (role not in ('SUPER_ADMIN','UNIVERSITY_ADMIN') and council_id is not null)
  )
);
create unique index ura_active_uq on public.user_role_assignments (user_id, role, coalesce(council_id, '00000000-0000-0000-0000-000000000000'::uuid)) where is_active;
create index on public.user_role_assignments (council_id) where is_active;

create table public.council_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id) on delete cascade,
  profile_id uuid not null references public.profiles(id),
  specialty_id uuid references public.specialties(id),
  membership_role text not null default 'member' check (membership_role in ('chair','deputy_chair','secretary','member')),
  is_voting boolean not null default true,
  term_start date,
  term_end date,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid
);
create unique index council_members_uq on public.council_members (council_id, profile_id) where deleted_at is null;

create table public.seminar_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id) on delete cascade,
  profile_id uuid not null references public.profiles(id),
  seminar_role text not null default 'member' check (seminar_role in ('chair','secretary','member','expert')),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid
);
create unique index seminar_members_uq on public.seminar_members (council_id, profile_id) where deleted_at is null;

create table public.supervisors (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  profile_id uuid references public.profiles(id),
  full_name text not null,
  academic_degree text,
  academic_title text,
  workplace text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid
);

do $$ declare t text; begin
  foreach t in array array['organizations','specialties','profiles','councils','council_specialties','council_authorizations','user_role_assignments','council_members','seminar_members','supervisors'] loop
    execute format('create trigger trg_%1$s_updated before update on public.%1$I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;
