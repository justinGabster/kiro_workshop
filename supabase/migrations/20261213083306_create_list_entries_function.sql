/*
  Migration: create_list_entries_function
  Purpose:   one call that returns a page of timeline cards: entry fields, an excerpt, media counts,
             the first photo and the first song title, with optional search and filters.
  Affects:   function public.list_entries.
  Notes:     security invoker, so RLS on entries and entry_media still applies.
             Paging is keyset-based on (entry_date, created_at), newest first.
             search_query uses websearch syntax (quotes, OR, -word) over the search column.
*/

create function public.list_entries(
  before_entry_date date default null,
  before_created_at timestamptz default null,
  search_query text default null,
  media_kind text default null,
  from_date date default null,
  to_date date default null,
  page_size integer default 20
)
returns table (
  id uuid,
  title text,
  excerpt text,
  entry_date date,
  created_at timestamptz,
  photo_count integer,
  audio_count integer,
  spotify_count integer,
  cover_path text,
  cover_thumb_path text,
  cover_alt text,
  cover_width integer,
  cover_height integer,
  song_title text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    entries.id,
    entries.title,
    left(entries.body, 280) as excerpt,
    entries.entry_date,
    entries.created_at,
    coalesce(media_counts.photo_count, 0)::integer as photo_count,
    coalesce(media_counts.audio_count, 0)::integer as audio_count,
    coalesce(media_counts.spotify_count, 0)::integer as spotify_count,
    cover.storage_path as cover_path,
    cover.thumb_path as cover_thumb_path,
    cover.alt_text as cover_alt,
    cover.width as cover_width,
    cover.height as cover_height,
    song.title as song_title
  from
    public.entries
  left join lateral (
    -- How many of each kind the entry holds, for the card icons.
    select
      count(*) filter (where entry_media.kind = 'image') as photo_count,
      count(*) filter (where entry_media.kind = 'audio') as audio_count,
      count(*) filter (where entry_media.kind = 'spotify') as spotify_count
    from public.entry_media
    where entry_media.entry_id = entries.id
  ) as media_counts on true
  left join lateral (
    -- The first photo in display order, for the card thumbnail.
    select
      entry_media.storage_path,
      entry_media.thumb_path,
      entry_media.alt_text,
      entry_media.width,
      entry_media.height
    from public.entry_media
    where entry_media.entry_id = entries.id
      and entry_media.kind = 'image'
    order by entry_media.position, entry_media.created_at
    limit 1
  ) as cover on true
  left join lateral (
    -- The first song title saved from oEmbed.
    select entry_media.title
    from public.entry_media
    where entry_media.entry_id = entries.id
      and entry_media.kind = 'spotify'
    order by entry_media.position, entry_media.created_at
    limit 1
  ) as song on true
  where
    entries.user_id = (select auth.uid())
    and (
      before_entry_date is null
      or (entries.entry_date, entries.created_at)
        < (before_entry_date, coalesce(before_created_at, 'infinity'::timestamptz))
    )
    and (
      nullif(trim(search_query), '') is null
      or entries.search @@ websearch_to_tsquery('english', search_query)
    )
    and (from_date is null or entries.entry_date >= from_date)
    and (to_date is null or entries.entry_date <= to_date)
    and (
      media_kind is null
      or exists (
        select 1
        from public.entry_media
        where entry_media.entry_id = entries.id
          and entry_media.kind = media_kind
      )
    )
  order by
    entries.entry_date desc,
    entries.created_at desc
  limit least(greatest(coalesce(page_size, 20), 1), 50);
$$;

comment on function public.list_entries(date, timestamptz, text, text, date, date, integer) is 'Timeline page for the signed-in user with optional full-text search, attachment and date filters.';

revoke all on function public.list_entries(date, timestamptz, text, text, date, date, integer) from public, anon;
grant execute on function public.list_entries(date, timestamptz, text, text, date, date, integer) to authenticated;
;
