/*
  Migration: create_profiles
  Purpose:   one profile row per auth user, created automatically when the user signs up.
  Affects:   schema private (new), table public.profiles,
             function private.handle_new_user, trigger on_auth_user_created on auth.users.
  Notes:     the private schema holds helper functions. It is not exposed through the Data API,
             so nothing in it can be called over HTTP.
*/

create schema if not exists private;
revoke all on schema private from public;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (display_name is null or char_length(display_name) between 1 and 80),
  created_at timestamptz not null default now()
);

comment on table public.profiles is 'One row per user with account settings such as the display name. Created by a trigger on sign-up.';

alter table public.profiles enable row level security;

-- Data API access: a signed-in user can read their profile and change its display name.
-- The project's default privileges grant nothing useful to anon/authenticated, so grant explicitly.
revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;
grant update (display_name) on table public.profiles to authenticated;

-- A user sees only their own profile row.
create policy "Users can view their own profile"
on public.profiles
for select
to authenticated
using ( (select auth.uid()) = id );

-- A user can update only their own profile row, and cannot hand it to someone else.
create policy "Users can update their own profile"
on public.profiles
for update
to authenticated
using ( (select auth.uid()) = id )
with check ( (select auth.uid()) = id );

-- No insert or delete policies on purpose: the trigger below inserts the row,
-- and deleting the auth user deletes the profile through the foreign key cascade.

create function private.handle_new_user()
returns trigger
language plpgsql
security definer -- runs as the owner because the Auth server, not the user, inserts into auth.users
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    nullif(left(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), 80), '')
  );
  return new;
end;
$$;

comment on function private.handle_new_user() is 'Creates the public.profiles row for a new auth user.';

revoke all on function private.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
after insert on auth.users
for each row
execute function private.handle_new_user();
;
