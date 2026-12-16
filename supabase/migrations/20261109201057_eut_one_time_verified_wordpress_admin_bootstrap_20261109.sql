create or replace function eut_migration.verified_legacy_admin_google()
returns uuid
language sql stable security definer
set search_path=pg_catalog
as $f$
  select u.id
  from auth.users u
  join auth.identities i on i.user_id=u.id and i.provider='google'
    and lower(coalesce(i.identity_data->>'email',''))=lower(btrim(u.email))
    and i.identity_data->>'email_verified'='true'
  join eut_migration.legacy_accounts a
    on lower(btrim(a.wp_email))=lower(btrim(u.email))
    and 'administrator'=any(a.roles)
  join eut_migration.account_activation_queue q
    on q.source_key=a.source_key and q.wp_user_id=a.wp_user_id
    and q.intended_type='admin_manual'
  where u.id=auth.uid() and u.email_confirmed_at is not null
  limit 1;
$f$;
revoke all on function eut_migration.verified_legacy_admin_google() from public,anon,authenticated;

create or replace function public.eut_can_bootstrap_legacy_admin()
returns boolean
language sql stable security definer
set search_path=pg_catalog
as $f$
  select auth.uid() is not null
    and (select eut_migration.verified_legacy_admin_google())=auth.uid()
    and not exists (
      select 1 from public.user_roles r where r.role='admin'::public.app_role
    );
$f$;
revoke all on function public.eut_can_bootstrap_legacy_admin() from public,anon;
grant execute on function public.eut_can_bootstrap_legacy_admin() to authenticated;

create or replace function public.eut_bootstrap_legacy_admin()
returns text
language plpgsql security definer
set search_path=pg_catalog
as $f$
declare
  v_user uuid := auth.uid();
  v_source text;
  v_wp_user_id bigint;
  v_old_auth uuid;
begin
  if v_user is null or (select eut_migration.verified_legacy_admin_google()) is distinct from v_user then
    raise exception 'verified original WordPress administrator Google account required';
  end if;
  perform pg_advisory_xact_lock(hashtext('eut_legacy_admin_one_time_bootstrap'));
  if exists(select 1 from public.user_roles r where r.role='admin'::public.app_role) then
    raise exception 'Administrator already initialized: request access from current admin';
  end if;
  select q.source_key,q.wp_user_id,a.auth_user_id
  into v_source,v_wp_user_id,v_old_auth
  from eut_migration.account_activation_queue q
  join eut_migration.legacy_accounts a
    on a.source_key=q.source_key and a.wp_user_id=q.wp_user_id
  where q.intended_type='admin_manual'
    and 'administrator'=any(a.roles)
    and lower(btrim(a.wp_email))=(
      select lower(btrim(u.email)) from auth.users u where u.id=v_user
    )
  for update of q,a;
  if not found then raise exception 'WordPress admin account missing'; end if;
  if v_old_auth is not null and v_old_auth<>v_user then
    raise exception 'WordPress admin account already associated';
  end if;
  insert into public.user_roles(user_id,role)
    values(v_user,'admin'::public.app_role)
    on conflict(user_id,role) do nothing;
  update eut_migration.account_activation_queue q
    set state='vinculada',linked_auth_user_id=v_user,linked_at=now()
    where q.source_key=v_source and q.wp_user_id=v_wp_user_id;
  update eut_migration.legacy_accounts a
    set auth_user_id=v_user,claim_status='verified'
    where a.source_key=v_source and a.wp_user_id=v_wp_user_id;
  return 'admin_ativado';
end;
$f$;
revoke all on function public.eut_bootstrap_legacy_admin() from public,anon;
grant execute on function public.eut_bootstrap_legacy_admin() to authenticated;
