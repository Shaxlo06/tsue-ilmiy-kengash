-- 0006: himoya, ovoz berish (faqat umumlashtirilgan natijalar), qarorlar, OAK
create table public.defense_announcements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  applicant_id uuid not null references public.applicants(id) on delete cascade,
  defense_at timestamptz not null, location text not null, online_url text, oak_announcement_url text,
  approved_on date, status public.workflow_status not null default 'DRAFT',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid references public.profiles(id)
);

create table public.defenses (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  applicant_id uuid not null references public.applicants(id) on delete cascade,
  scheduled_at timestamptz not null, ends_at timestamptz not null, room text,
  started_at timestamptz, finished_at timestamptz, quorum_required int check (quorum_required > 0),
  status public.workflow_status not null default 'SCHEDULED',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid references public.profiles(id),
  check (ends_at > scheduled_at)
);
-- Bir xonada bir vaqtda ikki himoya bo'lmasligi (scheduling conflict)
create extension if not exists btree_gist;
alter table public.defenses add constraint defenses_room_overlap_ex exclude using gist (
  room with =, tstzrange(scheduled_at, ends_at) with &&
) where (room is not null and status <> 'ARCHIVED');

create table public.defense_agenda (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  defense_id uuid not null references public.defenses(id) on delete cascade,
  item_order int not null, title text not null, planned_minutes int, started_at timestamptz, ended_at timestamptz, note text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid references public.profiles(id),
  unique (defense_id, item_order)
);

create table public.defense_attendance (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  defense_id uuid not null references public.defenses(id) on delete cascade,
  profile_id uuid not null references public.profiles(id), present boolean not null default false, specialty_match boolean,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid references public.profiles(id),
  unique (defense_id, profile_id)
);

create table public.defense_questions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  defense_id uuid not null references public.defenses(id) on delete cascade,
  asked_by_name text not null, question text not null, asked_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid references public.profiles(id)
);

create table public.defense_answers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  question_id uuid not null references public.defense_questions(id) on delete cascade,
  answer text not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid references public.profiles(id)
);

create table public.defense_transcripts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  defense_id uuid not null references public.defenses(id) on delete cascade,
  source text not null check (source in ('manual','speech_to_text')),
  content jsonb not null default '[]', -- [{speaker, start, end, text}]
  status text not null default 'draft' check (status in ('draft','reviewed','approved')),
  approved_by uuid references public.profiles(id), approved_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid references public.profiles(id)
);

create table public.voting_sessions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  defense_id uuid not null references public.defenses(id) on delete cascade,
  method text not null default 'paper' check (method in ('paper','electronic')), -- elektron faqat ruxsat bilan
  eligible_count int not null check (eligible_count >= 0),
  present_count int not null check (present_count >= 0),
  counting_commission jsonb not null default '[]',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid references public.profiles(id)
);

-- MAXFIYLIK: individual ovozlar saqlanmaydi — faqat rasmiy umumlashtirilgan natija
create table public.voting_results (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  voting_session_id uuid not null unique references public.voting_sessions(id) on delete cascade,
  votes_for int not null check (votes_for >= 0),
  votes_against int not null check (votes_against >= 0),
  votes_invalid int not null default 0 check (votes_invalid >= 0),
  protocol_document_id uuid references public.documents(id),
  confirmed_by uuid references public.profiles(id), confirmed_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid references public.profiles(id)
);

create table public.council_decisions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  applicant_id uuid references public.applicants(id),
  decision_number text, decided_on date not null, subject text not null, decision text not null,
  status text not null default 'draft' check (status in ('draft','approved')),
  document_id uuid references public.documents(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid references public.profiles(id)
);

create table public.meeting_protocols (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  meeting_type text not null check (meeting_type in ('preliminary_discussion','seminar','expert_commission','council_acceptance','defense','counting_commission')),
  related_id uuid, protocol_number text, held_on date not null,
  status text not null default 'draft' check (status in ('draft','approved')),
  document_id uuid references public.documents(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid references public.profiles(id)
);

create table public.oak_submissions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  applicant_id uuid not null references public.applicants(id) on delete cascade,
  responsible_id uuid references public.profiles(id), sent_on date, outgoing_letter_number text,
  status text not null default 'preparing' check (status in ('preparing','sent','received','additional_requested','resubmitted','accepted')),
  checklist jsonb not null default '[]', package_storage_path text, notes text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid references public.profiles(id)
);

create table public.oak_decisions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  applicant_id uuid not null references public.applicants(id) on delete cascade,
  decision_number text not null, decided_on date not null,
  outcome text not null check (outcome in ('approved','rejected','returned')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid references public.profiles(id)
);

create table public.degree_certificates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  council_id uuid not null references public.councils(id),
  applicant_id uuid not null unique references public.applicants(id) on delete cascade,
  oak_decision_id uuid references public.oak_decisions(id),
  diploma_series text, diploma_number text, issued_on date, handed_over_on date,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), created_by uuid references public.profiles(id)
);

do $$ declare t text; begin
  foreach t in array array['defense_announcements','defenses','defense_agenda','defense_attendance','defense_questions','defense_answers','defense_transcripts','voting_sessions','voting_results','council_decisions','meeting_protocols','oak_submissions','oak_decisions','degree_certificates'] loop
    execute format('create trigger trg_%1$s_updated before update on public.%1$I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;
