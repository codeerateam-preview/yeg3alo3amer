-- ===========================================================================
-- 0005_storage.sql — where the dashboard's photos live.
--
-- Run this in the Supabase project (it uses the `storage` schema, which only
-- exists there). The bucket is public to read because the photos are on the
-- public menu; only an admin can upload, replace or delete one.
-- ===========================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 4194304, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
  set public             = true,
      file_size_limit    = 4194304,
      allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp'];

drop policy if exists media_public_read   on storage.objects;
drop policy if exists media_admin_insert  on storage.objects;
drop policy if exists media_admin_update  on storage.objects;
drop policy if exists media_admin_delete  on storage.objects;

create policy media_public_read on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'media');

create policy media_admin_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'media' and public.is_admin());

create policy media_admin_update on storage.objects
  for update to authenticated
  using (bucket_id = 'media' and public.is_admin())
  with check (bucket_id = 'media' and public.is_admin());

create policy media_admin_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'media' and public.is_admin());
