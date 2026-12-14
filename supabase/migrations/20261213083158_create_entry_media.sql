/*
  Migration: create_entry_media
  Purpose:   photos, voice memos and Spotify items attached to an entry.
  Affects:   table public.entry_media, functions private.enforce_entry_media_limits and
             public.reorder_entry_media, trigger entry_media_enforce_limits.
  Notes:     image and audio rows point at a private Storage object under {user_id}/{entry_id}/.
             spotify rows hold the parsed type and id plus the oEmbed title and cover art.
             alt_text (photo description) and thumb_path (small preview image) are additions to
             the PRD data model for the accessibility and performance requirements.
*/

create table public.entry_media (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.entries (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('image', 'audio', 'spotify')),
  position integer not null default 0 check (position >= 0),

  -- image / audio
  storage_path text,
  thumb_path text,
  mime_type text check (mime_type is null or char_length(mime_type) <= 100),
  size_bytes integer check (size_bytes is null or size_bytes > 0),
  duration_sec numeric(6, 2) check (duration_sec is null or (duration_sec > 0 and duration_sec <= 305)),
  width integer check (width is null or width > 0),
  height integer check (height is null or height > 0),
  alt_text text check (alt_text is null or char_length(alt_text) <= 300),

  -- spotify
  spotify_type text check (spotify_type in ('track', 'album', 'playlist', 'episode')),
  spotify_id text check (spotify_id is null or spotify_id ~ '^[A-Za-z0-9]{22}$'),
  spotify_url text check (spotify_url is null or spotify_url ~ '^https://open\.spotify\.com/(track|album|playlist|episode)/[A-Za-z0-9]{22}$'),
  title text check (title is null or char_length(title) <= 300),
  thumbnail_url text check (thumbnail_url is null or thumbnail_url ~ '^https://'),

  created_at timestamptz not null default now(),

  -- The right columns must be filled for each kind.
  constraint entry_media_kind_columns check (
    (
      kind in ('image', 'audio')
      and storage_path is not null
      and mime_type is not null
      and size_bytes is not null
      and spotify_type is null
      and spotify_id is null
      and spotify_url is null
    )
    or (
      kind = 'spotify'
      and spotify_type is not null
      and spotify_id is not null
      and spotify_url is not null
      and storage_path is null
      and thumb_path is null
    )
  ),
  constraint entry_media_image_columns check (kind <> 'image' or (width is not null and height is not null)),
  constraint entry_media_audio_columns check (kind <> 'audio' or (duration_sec is not null and thumb_path is null)),

  -- Files must sit in the owner's folder for this entry.
  constraint entry_media_storage_path_folder check (
    storage_path is null or storage_path like (user_id::text || '/' || entry_id::text || '/%')
  ),
  constraint entry_media_thumb_path_folder check (
    thumb_path is null or thumb_path like (user_id::text || '/' || entry_id::text || '/%')
  )
);

comment on table public.entry_media is 'Photos, voice memos and Spotify items attached to a journal entry, in display order.';

create index entry_media_entry_id_position_idx on public.entry_media (entry_id, position);
create index entry_media_user_id_idx on public.entry_media (user_id);

alter table public.entry_media enable row level security;

-- Data API access for signed-in users only. After insert, only the order and the alt text can change.
revoke all on table public.entry_media from anon, authenticated;
grant select, insert, delete on table public.entry_media to authenticated;
grant update (position, alt_text) on table public.entry_media to authenticated;

create policy "Users can view their own entry media"
on public.entry_media
for select
to authenticated
using ( (select auth.uid()) = user_id );

-- Inserts must also point at an entry the same user owns.
create policy "Users can add media to their own entries"
on public.entry_media
for insert
to authenticated
with check (
  (select auth.uid()) = user_id
  and entry_id in (
    select entries.id
    from public.entries
    where entries.user_id = (select auth.uid())
  )
);

create policy "Users can update their own entry media"
on public.entry_media
for update
to authenticated
using ( (select auth.uid()) = user_id )
with check (
  (select auth.uid()) = user_id
  and entry_id in (
    select entries.id
    from public.entries
    where entries.user_id = (select auth.uid())
  )
);

create policy "Users can delete their own entry media"
on public.entry_media
for delete
to authenticated
using ( (select auth.uid()) = user_id );

/*
  Per-entry limits: 10 photos, 5 voice memos, 3 Spotify items.
  New rows are appended to the end of their kind's order.
  The advisory lock serialises concurrent inserts for one entry so the count stays correct.
*/
create function private.enforce_entry_media_limits()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  existing_count integer;
  next_position integer;
  max_allowed integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(new.entry_id::text, 0));

  select count(*), coalesce(max(entry_media.position) + 1, 0)
  into existing_count, next_position
  from public.entry_media
  where entry_media.entry_id = new.entry_id
    and entry_media.kind = new.kind;

  max_allowed := case new.kind
    when 'image' then 10
    when 'audio' then 5
    when 'spotify' then 3
  end;

  if existing_count >= max_allowed then
    raise exception 'media_limit_reached: an entry can hold at most % items of kind %', max_allowed, new.kind
      using errcode = 'check_violation';
  end if;

  new.position := next_position;
  return new;
end;
$$;

comment on function private.enforce_entry_media_limits() is 'Caps photos, voice memos and songs per entry and appends new media to the end of the order.';

revoke all on function private.enforce_entry_media_limits() from public, anon;

create trigger entry_media_enforce_limits
before insert on public.entry_media
for each row
execute function private.enforce_entry_media_limits();

/*
  Reorder the media of one kind in one entry in a single statement.
  ordered_ids lists every id in the new order; ids from other entries or users are ignored
  because RLS limits the update to the caller's own rows.
*/
create function public.reorder_entry_media(target_entry_id uuid, ordered_ids uuid[])
returns void
language sql
security invoker
set search_path = ''
as $$
  update public.entry_media
  set position = array_position(ordered_ids, entry_media.id) - 1
  where entry_media.entry_id = target_entry_id
    and entry_media.id = any (ordered_ids);
$$;

comment on function public.reorder_entry_media(uuid, uuid[]) is 'Sets the display order of an entry''s media from an ordered list of ids.';

revoke all on function public.reorder_entry_media(uuid, uuid[]) from public, anon;
grant execute on function public.reorder_entry_media(uuid, uuid[]) to authenticated;
;
