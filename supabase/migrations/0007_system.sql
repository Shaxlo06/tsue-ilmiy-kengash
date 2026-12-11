-- 0007: taqvim, bildirishnomalar, AI, media, audit, sozlamalar
create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  applicant_id uuid references public.applicants(id) on delete cascade,
  event_type text not null check (event_type in ('seminar','expert_commission','council_meeting','defense','review_deadline','document_deadline','oak_deadline')),
  title text not null, starts_at timestamptz not null, ends_at timestamptz, room text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid references public.profiles(id),
  check (ends_at is null or ends_at >= starts_at)
);
create index on public.calendar_events (council_id, starts_at);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid references public.councils(id),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null, title text not null, body text not null, link text,
  channels text[] not null default array['in_app'],
  read_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid
);
create index on public.notifications (user_id, created_at desc);

create table public.ai_analysis_jobs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  applicant_id uuid references public.applicants(id) on delete cascade,
  document_version_id uuid references public.document_versions(id),
  kind text not null check (kind in ('dissertation','abstract','publications','transcript')),
  status text not null default 'queued' check (status in ('queued','running','done','failed','blocked_by_policy')),
  data_processing_approved_by uuid references public.profiles(id), -- maxfiy ma'lumot yuborishga ruxsat
  error text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid references public.profiles(id)
);

create table public.ai_analysis_results (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  job_id uuid not null references public.ai_analysis_jobs(id) on delete cascade,
  issue text not null, page int, excerpt text, category text not null, recommendation text,
  expert_status text not null default 'pending' check (expert_status in ('pending','confirmed','dismissed')), -- AI tavsiyaviy
  reviewed_by uuid references public.profiles(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid
);

create table public.media_recordings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  related_type text not null check (related_type in ('seminar','defense')), related_id uuid not null,
  storage_path text not null, mime_type text not null, duration_seconds int,
  consent_recorded boolean not null default false check (consent_recorded), -- faqat xabardor qilish asosida
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid references public.profiles(id)
);

-- Audit: faqat service role yozadi; o'zgartirish va o'chirish taqiqlangan (append-only)
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_username text,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  council_id uuid references public.councils(id),
  details jsonb not null default '{}',
  ip text,
  created_at timestamptz not null default now()
);
create index on public.audit_logs (created_at desc);
create index on public.audit_logs (council_id, created_at desc);
create index on public.audit_logs (entity_id);

create or replace function public.audit_logs_immutable() returns trigger language plpgsql as $$
begin raise exception 'Audit jurnali o‘zgartirilmaydi' using errcode = '42501'; end $$;
create trigger trg_audit_logs_immutable before update or delete on public.audit_logs for each row execute function public.audit_logs_immutable();

create table public.system_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id)
);

-- Sirlar bu yerda SAQLANMAYDI (faqat env / Vault); faqat yoqilganlik va oshkor bo'lmagan sozlamalar
create table public.integration_settings (
  key text primary key,
  enabled boolean not null default false,
  config jsonb not null default '{}',
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id)
);

do $$ declare t text; begin
  foreach t in array array['calendar_events','notifications','ai_analysis_jobs','ai_analysis_results','media_recordings','system_settings','integration_settings'] loop
    execute format('create trigger trg_%1$s_updated before update on public.%1$I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;
