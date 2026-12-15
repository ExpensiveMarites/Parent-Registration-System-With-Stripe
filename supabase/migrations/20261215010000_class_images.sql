-- Class photos: an image URL per class, stored in a public Storage bucket.

alter table public.classes add column if not exists image_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'class-images',
  'class-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

-- Anyone can view class photos (the bucket is public); only admins can
-- upload, replace or delete them. Relies on the existing public.is_admin().
drop policy if exists "class images are public" on storage.objects;
create policy "class images are public"
  on storage.objects for select
  using (bucket_id = 'class-images');

drop policy if exists "admins upload class images" on storage.objects;
create policy "admins upload class images"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'class-images' and public.is_admin());

drop policy if exists "admins update class images" on storage.objects;
create policy "admins update class images"
  on storage.objects for update to authenticated
  using (bucket_id = 'class-images' and public.is_admin());

drop policy if exists "admins delete class images" on storage.objects;
create policy "admins delete class images"
  on storage.objects for delete to authenticated
  using (bucket_id = 'class-images' and public.is_admin());
