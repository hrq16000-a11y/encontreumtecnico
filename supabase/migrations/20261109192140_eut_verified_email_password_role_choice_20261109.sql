create or replace function public.choose_account_type(_role public.app_role)
returns void
language plpgsql
security definer
set search_path = pg_catalog, auth, public
as $function$
declare
  v_user uuid;
begin
  v_user := auth.uid();
  if v_user is null then
    raise exception 'not authenticated';
  end if;
  if _role not in ('tecnico'::public.app_role, 'cliente'::public.app_role) then
    raise exception 'invalid role';
  end if;

  -- Never grant a role on the basis of user-editable metadata.
  -- Keep the historical Google proof, but also allow confirmed email/password
  -- identities whose email matches the confirmed auth.users email.
  if not exists (
    select 1
    from auth.users u
    join auth.identities i
      on i.user_id = u.id
     and i.provider in ('google', 'email')
    where u.id = v_user
      and u.email_confirmed_at is not null
      and lower(coalesce(i.identity_data->>'email', '')) = lower(u.email)
  ) then
    raise exception 'verified email or Google sign-in required';
  end if;

  insert into public.user_roles(user_id, role)
  values (v_user, _role)
  on conflict (user_id, role) do nothing;
end;
$function$;

revoke all on function public.choose_account_type(public.app_role) from public, anon;
grant execute on function public.choose_account_type(public.app_role) to authenticated;
