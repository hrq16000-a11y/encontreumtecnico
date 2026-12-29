
-- Not exposed to PostgREST: common verified-mail evidence for the two
-- explicitly user-invoked RPCs below.
create or replace function eut_migration.confirmed_current_email()
returns text
language sql stable security definer
set search_path = pg_catalog
as $function$
  select lower(btrim(u.email))
  from auth.users u
  where u.id = auth.uid()
    and u.email is not null
    and u.email_confirmed_at is not null
    and (
      exists (
        select 1 from auth.identities i
        where i.user_id=u.id
          and i.provider='google'
          and lower(coalesce(i.identity_data->>'email',''))=lower(btrim(u.email))
          and coalesce(i.identity_data->>'email_verified','true') <> 'false'
      )
      or (
        -- A password signup must have been sent a confirmation email;
        -- this deliberately rejects accounts silently auto-confirmed.
        u.confirmation_sent_at is not null
        and u.email_confirmed_at >= u.confirmation_sent_at
        and exists (
          select 1 from auth.identities i
          where i.user_id=u.id
            and i.provider='email'
            and lower(coalesce(i.identity_data->>'email',''))=lower(btrim(u.email))
        )
      )
    )
  limit 1;
$function$;
revoke all on function eut_migration.confirmed_current_email() from public,anon,authenticated;

create or replace function public.eut_my_legacy_account()
returns table(legacy_name text, intended_type text, directory_profiles integer, activation_state text)
language sql stable security definer
set search_path = pg_catalog
as $function$
  select left(coalesce(nullif(btrim(a.display_name),''),'Conta antiga'),100),
         q.intended_type, q.directory_profiles, q.state
  from eut_migration.account_activation_queue q
  join eut_migration.legacy_accounts a
    on a.source_key=q.source_key and a.wp_user_id=q.wp_user_id
  where q.intended_type in ('tecnico','cliente')
    and lower(btrim(a.wp_email)) = (select eut_migration.confirmed_current_email())
  limit 1;
$function$;
revoke all on function public.eut_my_legacy_account() from public,anon;
grant execute on function public.eut_my_legacy_account() to authenticated;

create or replace function public.eut_link_my_legacy_account()
returns text
language plpgsql security definer
set search_path = pg_catalog
as $function$
declare
  v_user uuid := auth.uid();
  v_email text;
  v_source text;
  v_old_user_id bigint;
  v_type text;
  v_existing uuid;
  v_state text;
  v_changed integer;
begin
  if v_user is null then raise exception 'authentication required'; end if;
  v_email := eut_migration.confirmed_current_email();
  if v_email is null then
    raise exception 'verified email or Google identity required';
  end if;

  select q.source_key, q.wp_user_id, q.intended_type, q.linked_auth_user_id, q.state
    into v_source,v_old_user_id,v_type,v_existing,v_state
  from eut_migration.account_activation_queue q
  join eut_migration.legacy_accounts a
    on a.source_key=q.source_key and a.wp_user_id=q.wp_user_id
  where lower(btrim(a.wp_email))=v_email and q.intended_type in ('tecnico','cliente')
  for update of q,a;
  if not found then return 'sem_correspondencia'; end if;
  if v_existing is not null and v_existing<>v_user then
    raise exception 'legacy account already linked';
  end if;
  if not exists (
    select 1 from public.user_roles r
    where r.user_id=v_user and r.role=v_type::public.app_role
  ) then return 'papel_divergente'; end if;
  if v_state='vinculada' and v_existing=v_user then return 'ja_vinculada'; end if;

  update eut_migration.legacy_accounts a
     set auth_user_id=v_user,
         claim_status=case when v_type='cliente' then 'verified' else 'pending_review' end
   where a.source_key=v_source and a.wp_user_id=v_old_user_id
     and (a.auth_user_id is null or a.auth_user_id=v_user);
  get diagnostics v_changed = row_count;
  if v_changed<>1 then raise exception 'legacy account association conflict'; end if;
  
  update eut_migration.account_activation_queue q
  set state='vinculada',linked_auth_user_id=v_user,linked_at=now()
  where q.source_key=v_source and q.wp_user_id=v_old_user_id
    and (q.linked_auth_user_id is null or q.linked_auth_user_id=v_user);
  get diagnostics v_changed=row_count;
  if v_changed<>1 then raise exception 'legacy activation association conflict'; end if;
  return 'vinculada';
end;
$function$;
revoke all on function public.eut_link_my_legacy_account() from public,anon;
grant execute on function public.eut_link_my_legacy_account() to authenticated;
