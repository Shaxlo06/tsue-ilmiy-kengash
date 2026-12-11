-- 0004: hujjatlar boshqaruvi, nashrlar, shablonlar
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  applicant_id uuid references public.applicants(id) on delete cascade,
  stage_id uuid references public.workflow_stages(id),
  document_type_id uuid not null references public.document_types(id),
  title text not null,
  current_version int not null default 1,
  review_status public.workflow_status not null default 'SUBMITTED',
  approved_by uuid references public.profiles(id),
  approved_at timestamptz,
  is_locked boolean not null default false, -- tasdiqlangandan keyin o'zgartirib bo'lmaydi
  confidentiality text not null default 'council' check (confidentiality in ('public','council','restricted','personal')),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id)
);
create index on public.documents (council_id, applicant_id) where deleted_at is null;

create table public.document_versions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  document_id uuid not null references public.documents(id) on delete cascade,
  version int not null check (version > 0),
  storage_bucket text not null default 'documents',
  storage_path text not null,
  file_name text not null,
  mime_type text not null check (mime_type in (
    'application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'image/jpeg','image/png','audio/mpeg','audio/wav','video/mp4')),
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 5368709120),
  checksum_sha256 text not null check (checksum_sha256 ~ '^[0-9a-f]{64}$'),
  malware_scan_status text not null default 'pending' check (malware_scan_status in ('pending','clean','infected','not_configured')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id),
  unique (document_id, version),
  unique (storage_bucket, storage_path)
);
alter table public.dissertation_versions add constraint dissertation_versions_document_fk foreign key (document_id) references public.documents(id);

create table public.document_reviews (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  document_version_id uuid not null references public.document_versions(id) on delete cascade,
  reviewer_id uuid not null references public.profiles(id),
  status public.workflow_status not null check (status in ('UNDER_REVIEW','REVISION_REQUIRED','APPROVED','REJECTED')),
  comment text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id)
);

create table public.document_approvals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  document_id uuid not null references public.documents(id) on delete cascade,
  approver_id uuid not null references public.profiles(id),
  decision text not null check (decision in ('approved','returned')),
  comment text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id)
);

create table public.publications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  applicant_id uuid not null references public.applicants(id) on delete cascade,
  title text not null,
  authors text not null,
  venue text,
  pub_type public.publication_type not null,
  published_on date,
  doi text check (doi is null or doi ~* '^10\.\d{4,9}/\S+$'),
  issn text, isbn text, volume text, issue text, pages text, country text, url text,
  document_id uuid references public.documents(id),
  scopus_status public.verification_status not null default 'UNVERIFIED',
  wos_status public.verification_status not null default 'UNVERIFIED',
  oak_list_status public.verification_status not null default 'UNVERIFIED',
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id)
);

create table public.publication_verifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  publication_id uuid not null references public.publications(id) on delete cascade,
  source text not null check (source in ('manual','crossref','orcid','scopus','wos','oak_list')),
  status public.verification_status not null,
  verified_by uuid references public.profiles(id),
  evidence jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id)
);

create table public.implementation_documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  applicant_id uuid not null references public.applicants(id) on delete cascade,
  organization_name text not null,
  certificate_number text,
  issued_on date,
  document_id uuid references public.documents(id),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id)
);

create table public.document_templates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid references public.councils(id), -- null = umumiy shablon
  code text not null,
  name text not null,
  version int not null default 1,
  storage_path text not null,
  placeholders text[] not null default '{}',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id),
  unique (organization_id, code, version)
);

create table public.generated_documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  applicant_id uuid references public.applicants(id),
  template_id uuid not null references public.document_templates(id),
  document_number text,
  status text not null default 'draft' check (status in ('draft','final')),
  storage_path_docx text,
  storage_path_pdf text,
  finalized_by uuid references public.profiles(id),
  finalized_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id),
  check (status = 'draft' or (finalized_by is not null and finalized_at is not null))
);

do $$ declare t text; begin
  foreach t in array array['documents','document_versions','document_reviews','document_approvals','publications','publication_verifications','implementation_documents','document_templates','generated_documents'] loop
    execute format('create trigger trg_%1$s_updated before update on public.%1$I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- Tasdiqlangan (qulflangan) hujjatga yangi versiya qo'shishni taqiqlash
create or replace function public.prevent_locked_document_change() returns trigger language plpgsql as $$
begin
  if exists (select 1 from public.documents d where d.id = new.document_id and d.is_locked) then
    raise exception 'Tasdiqlangan hujjatni o‘zgartirib bo‘lmaydi' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger trg_document_versions_locked before insert on public.document_versions for each row execute function public.prevent_locked_document_change();
