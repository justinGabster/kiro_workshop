/*
  Migration: create_storage_buckets
  Purpose:   private buckets for entry photos and voice memos, with per-user folder policies.
  Affects:   storage.buckets rows entry-images and entry-audio, policies on storage.objects.
  Notes:     object names follow {user_id}/{entry_id}/{uuid}.{ext}.
             A user can read, upload and delete only objects whose first folder is their own id.
             Uploads must also go into the folder of an entry the user owns.
             Files are read through short-lived signed URLs; nothing is public.
*/

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'entry-images',
    'entry-images',
    false,
    10485760, -- 10 MB
    array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif']
  ),
  (
    'entry-audio',
    'entry-audio',
    false,
    15728640, -- 15 MB
    array[
      'audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/aac',
      'audio/wav', 'audio/x-wav', 'audio/wave', 'audio/x-m4a', 'audio/m4a'
    ]
  );

-- Read: needed to create signed URLs and to list an entry's files for cleanup.
create policy "Users can read files in their own folder"
on storage.objects
for select
to authenticated
using (
  bucket_id in ('entry-images', 'entry-audio')
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

-- Upload: only into {own user id}/{an entry the user owns}/.
create policy "Users can upload files to their own entries"
on storage.objects
for insert
to authenticated
with check (
  bucket_id in ('entry-images', 'entry-audio')
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (storage.foldername(name))[2] in (
    select entries.id::text
    from public.entries
    where entries.user_id = (select auth.uid())
  )
);

-- Delete: only the user's own folder, even after the entry row is gone, so cleanup always works.
create policy "Users can delete files in their own folder"
on storage.objects
for delete
to authenticated
using (
  bucket_id in ('entry-images', 'entry-audio')
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

-- No update policy: files are never overwritten in place, so upsert is refused.
;
