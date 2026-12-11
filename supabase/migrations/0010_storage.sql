-- 0010: Supabase Storage — faqat PRIVATE bucketlar. Fayllarga kirish faqat
-- server tomonidan yaratilgan, muddati cheklangan signed URL orqali.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('documents', 'documents', false, 104857600, array[
    'application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'image/jpeg','image/png']),
  ('media', 'media', false, 5368709120, array['audio/mpeg','audio/wav','video/mp4']),
  ('templates', 'templates', false, 20971520, array['application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do update set public = false;

-- Yo'l formati: {council_id}/{applicant_id}/{document_id}/{version}-{file}
-- O'qish: kengash monitoring rollari yoki talabgorning o'zi; yozish: applicants.manage
create policy storage_documents_select on storage.objects for select to authenticated
  using (bucket_id in ('documents','media') and public.can_view_applicant(
    nullif(split_part(name, '/', 2), '')::uuid, nullif(split_part(name, '/', 1), '')::uuid));
create policy storage_documents_insert on storage.objects for insert to authenticated
  with check (bucket_id in ('documents','media') and public.can_manage_applicants(nullif(split_part(name, '/', 1), '')::uuid));
create policy storage_templates_select on storage.objects for select to authenticated
  using (bucket_id = 'templates' and public.has_permission_anywhere('applicants.manage'));
create policy storage_templates_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'templates' and public.has_permission('templates.manage'));
-- UPDATE/DELETE policy yo'q: fayllar versiyalanadi, o'chirish faqat service role orqali (retention siyosati).
