/*
  Migration: create_delete_account_function
  Purpose:   let a signed-in user delete their own account. Deleting the auth.users row cascades to
             profiles, entries and entry_media through the foreign keys.
  Affects:   function private.delete_current_user (security definer), function public.delete_my_account.
  Notes:     DESTRUCTIVE by design: the call removes the caller's account and all their rows.
             Creating the functions deletes nothing; they run only when a user confirms deletion in the app.
             The function takes no arguments and only ever deletes auth.uid(), so a user cannot delete anyone else.
             Storage files cannot be deleted from SQL; the app removes them through the Storage API
             before it calls this function.
             The privileged part lives in the private schema, which the Data API does not expose.
             The public wrapper is the only callable entry point.
*/

create function private.delete_current_user()
returns void
language plpgsql
security definer -- needs the owner's rights to delete from auth.users
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
begin
  if current_user_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  delete from auth.users
  where auth.users.id = current_user_id;
end;
$$;

comment on function private.delete_current_user() is 'Deletes the calling user from auth.users. Cascades to all of their journal rows.';

revoke all on function private.delete_current_user() from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.delete_current_user() to authenticated;

create function public.delete_my_account()
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.delete_current_user();
$$;

comment on function public.delete_my_account() is 'Deletes the signed-in user''s account and every row they own. Storage files must be removed first.';

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
