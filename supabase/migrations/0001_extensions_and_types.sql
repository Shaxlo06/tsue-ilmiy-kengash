-- TSUE Ilmiy Kengash — 0001: kengaytmalar va tiplar
create extension if not exists pgcrypto;
create extension if not exists citext;

create type public.app_role as enum (
  'SUPER_ADMIN','UNIVERSITY_ADMIN','COUNCIL_CHAIR','DEPUTY_CHAIR','SCIENTIFIC_SECRETARY',
  'COUNCIL_MEMBER','SEMINAR_MEMBER','SUPERVISOR','REVIEWER','APPLICANT'
);
create type public.workflow_status as enum (
  'NOT_STARTED','DRAFT','SUBMITTED','UNDER_REVIEW','REVISION_REQUIRED','RESUBMITTED','APPROVED',
  'REJECTED','SCHEDULED','IN_PROGRESS','COMPLETED','OVERDUE','ARCHIVED'
);
create type public.degree_type as enum ('PHD','DSC');
create type public.account_status as enum ('active','inactive','blocked');
create type public.specialty_kind as enum ('permanent','one_time');
create type public.applicant_phase as enum ('registration','expertise','seminar','preparation','defense','oak','archive');
create type public.review_category as enum ('OFFICIAL_OPPONENT','LEADING_ORGANIZATION','LOCAL','FOREIGN','ABSTRACT','ADDITIONAL_EXPERT');
create type public.publication_type as enum ('ARTICLE','INTERNATIONAL_ARTICLE','NATIONAL_ARTICLE','CONFERENCE_THESIS','MONOGRAPH','PATENT','SOFTWARE_CERTIFICATE','OTHER');
create type public.verification_status as enum ('UNVERIFIED','VERIFIED','REJECTED');

-- updated_at ni avtomatik yangilash
create or replace function public.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
