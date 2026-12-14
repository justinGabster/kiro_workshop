/*
  Migration: create_entries
  Purpose:   journal entries (title, body text, entry date) owned by one user.
  Affects:   table public.entries, function private.set_updated_at, trigger entries_set_updated_at.
  Notes:     search is a generated tsvector over title (weight A) and body (weight B) for full-text search.
*/

create table public.entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text check (title is null or char_length(title) between 1 and 120),
  body text not null default '' check (char_length(body) <= 20000),
  entry_date date not null default current_date,
  mood text check (mood is null or char_length(mood) <= 40), -- P2, no UI yet
  search tsvector generated always as (
    setweight(to_tsvector('english', coalesce(title, '')), 'A')
    || setweight(to_tsvector('english', body), 'B')
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.entries is 'Journal entries. Each row belongs to one user; photos, voice memos and songs live in public.entry_media.';

-- Timeline: newest entry date first, then newest created first.
create index entries_user_id_entry_date_idx on public.entries (user_id, entry_date desc, created_at desc);

-- Full-text search over title and body.
create index entries_search_idx on public.entries using gin (search);

alter table public.entries enable row level security;

-- Data API access for signed-in users only. Only the writable fields can be updated.
revoke all on table public.entries from anon, authenticated;
grant select, insert, delete on table public.entries to authenticated;
grant update (title, body, entry_date, mood) on table public.entries to authenticated;

create policy "Users can view their own entries"
on public.entries
for select
to authenticated
using ( (select auth.uid()) = user_id );

create policy "Users can create entries for themselves"
on public.entries
for insert
to authenticated
with check ( (select auth.uid()) = user_id );

create policy "Users can update their own entries"
on public.entries
for update
to authenticated
using ( (select auth.uid()) = user_id )
with check ( (select auth.uid()) = user_id );

create policy "Users can delete their own entries"
on public.entries
for delete
to authenticated
using ( (select auth.uid()) = user_id );

-- Keep updated_at current on every update.
create function private.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

comment on function private.set_updated_at() is 'Trigger helper that stamps updated_at with the current time.';

revoke all on function private.set_updated_at() from public, anon;

create trigger entries_set_updated_at
before update on public.entries
for each row
execute function private.set_updated_at();
;
