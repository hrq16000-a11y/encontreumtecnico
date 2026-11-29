-- Reconstructed from applied history; production-only owner email redacted for public replay.
-- This placeholder is for local/preview environments only; production remains unchanged.

-- R4: user role registration must also require verified Google identity.
create or replace function public.choose_account_type(_role public.app_role)
returns void language plpgsql security definer
set search_path=pg_catalog,auth,public
as $f$
declare v_user uuid;
begin
 v_user := auth.uid();
 if v_user is null then
   raise exception 'not authenticated';
 end if;
 if _role not in ('tecnico'::public.app_role,'cliente'::public.app_role) then
   raise exception 'invalid role';
 end if;
 if not exists (
   select 1 from auth.users u
   join auth.identities i on i.user_id=u.id and i.provider='google'
   where u.id=v_user
     and u.email_confirmed_at is not null
     and lower(coalesce(i.identity_data->>'email',''))=lower(u.email)
 ) then
   raise exception 'verified Google sign-in required';
 end if;
 insert into public.user_roles(user_id,role) values(v_user,_role)
 on conflict(user_id,role) do nothing;
end;
$f$;

revoke all on function public.choose_account_type(public.app_role)
  from public,anon;
grant execute on function public.choose_account_type(public.app_role)
  to authenticated;

-- Owner admin requires the trusted Google identity for the same email, not
-- merely a verified email/password Auth account plus unrelated identity.
create or replace function eut_migration.grant_google_owner_admin(p_uid uuid)
returns void language plpgsql security definer
set search_path=pg_catalog,auth,public,eut_migration
as $f$
begin
  if p_uid is null then return; end if;
  if exists (
    select 1 from auth.users u
    where u.id=p_uid
      and lower(u.email)='owner@example.invalid'
      and u.email_confirmed_at is not null
      and exists(
        select 1 from auth.identities i
        where i.user_id=u.id
          and i.provider='google'
          and lower(coalesce(i.identity_data->>'email',''))=lower(u.email)
      )
  ) then
    insert into public.user_roles(user_id,role)
    values(p_uid,'admin'::public.app_role)
    on conflict(user_id,role) do nothing;
  end if;
end;
$f$;

revoke all on function eut_migration.grant_google_owner_admin(uuid)
  from public,anon,authenticated;
