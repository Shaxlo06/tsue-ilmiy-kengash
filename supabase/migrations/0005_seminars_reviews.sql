-- 0005: muhokama, seminar, ekspert komissiyasi, opponentlar, taqrizlar
create table public.preliminary_discussions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  applicant_id uuid not null references public.applicants(id) on delete cascade,
  held_at timestamptz, location text, participants jsonb not null default '[]',
  recommendations text, protocol_document_id uuid references public.documents(id),
  status public.workflow_status not null default 'SCHEDULED',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid references public.profiles(id)
);

create table public.seminars (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  applicant_id uuid not null references public.applicants(id) on delete cascade,
  scheduled_at timestamptz, location text, online_url text,
  chair_id uuid references public.profiles(id), secretary_id uuid references public.profiles(id),
  recording_consent boolean not null default false,
  status public.workflow_status not null default 'SCHEDULED',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid references public.profiles(id)
);

create table public.seminar_attendance (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  seminar_id uuid not null references public.seminars(id) on delete cascade,
  profile_id uuid not null references public.profiles(id),
  present boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid references public.profiles(id),
  unique (seminar_id, profile_id)
);

create table public.seminar_questions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  seminar_id uuid not null references public.seminars(id) on delete cascade,
  asked_by uuid references public.profiles(id), question text not null, answer text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid references public.profiles(id)
);

create table public.seminar_conclusions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  seminar_id uuid not null references public.seminars(id) on delete cascade,
  outcome text not null check (outcome in ('recommended','revision_required')),
  conclusion text not null, criteria_scores jsonb not null default '{}',
  protocol_document_id uuid references public.documents(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid references public.profiles(id),
  unique (seminar_id)
);

create table public.expert_commissions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  applicant_id uuid not null references public.applicants(id) on delete cascade,
  formed_on date, final_conclusion text,
  status public.workflow_status not null default 'IN_PROGRESS',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid references public.profiles(id)
);

create table public.commission_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  commission_id uuid not null references public.expert_commissions(id) on delete cascade,
  profile_id uuid not null references public.profiles(id),
  is_head boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid references public.profiles(id),
  unique (commission_id, profile_id)
);

create table public.expert_reviews (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  commission_id uuid not null references public.expert_commissions(id) on delete cascade,
  expert_id uuid not null references public.profiles(id),
  novelty_assessment text, practical_assessment text, publications_compliance text,
  conclusion text, status public.workflow_status not null default 'DRAFT',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid references public.profiles(id),
  unique (commission_id, expert_id)
);

create table public.reviewers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  profile_id uuid references public.profiles(id),
  full_name text not null, academic_degree text, academic_title text, workplace text, position text,
  specialty_code text, country text, email citext, phone text, preferred_locale text not null default 'uz',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid references public.profiles(id)
);

create table public.reviewer_assignments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  applicant_id uuid not null references public.applicants(id) on delete cascade,
  reviewer_id uuid not null references public.reviewers(id),
  category public.review_category not null,
  due_date date, consent_given_at timestamptz,
  conflict_of_interest_declared boolean not null default false, conflict_details text,
  status public.workflow_status not null default 'NOT_STARTED',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid references public.profiles(id),
  unique (applicant_id, reviewer_id, category)
);

create table public.leading_organizations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  applicant_id uuid not null references public.applicants(id) on delete cascade,
  name text not null, representative text, referral_letter_number text, referral_sent_on date,
  status public.workflow_status not null default 'NOT_STARTED',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid references public.profiles(id)
);

create table public.organization_reviews (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  leading_organization_id uuid not null references public.leading_organizations(id) on delete cascade,
  discussed_on date, conclusion text, protocol_document_id uuid references public.documents(id), review_document_id uuid references public.documents(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid references public.profiles(id)
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  applicant_id uuid not null references public.applicants(id) on delete cascade,
  reviewer_assignment_id uuid references public.reviewer_assignments(id),
  category public.review_category not null,
  reviewer_name text not null, reviewer_organization text, country text, language text,
  received_on date, document_id uuid references public.documents(id),
  verification_status public.workflow_status not null default 'SUBMITTED',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid references public.profiles(id)
);

create table public.review_comments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  review_id uuid not null references public.reviews(id) on delete cascade,
  remark text not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid references public.profiles(id)
);

create table public.applicant_responses (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  review_comment_id uuid not null references public.review_comments(id) on delete cascade,
  response text not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid references public.profiles(id)
);

create table public.abstract_distribution (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  applicant_id uuid not null references public.applicants(id) on delete cascade,
  recipient text not null, sent_on date, channel text check (channel in ('post','email','hand','system')),
  delivered_confirmed_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid references public.profiles(id)
);

do $$ declare t text; begin
  foreach t in array array['preliminary_discussions','seminars','seminar_attendance','seminar_questions','seminar_conclusions','expert_commissions','commission_members','expert_reviews','reviewers','reviewer_assignments','leading_organizations','organization_reviews','reviews','review_comments','applicant_responses','abstract_distribution'] loop
    execute format('create trigger trg_%1$s_updated before update on public.%1$I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;
