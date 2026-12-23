-- Reconstructed from applied history; production-only owner email redacted for public replay.
-- This placeholder is for local/preview environments only; production remains unchanged.

-- R4: Admin privilege must require Google identity AND verified email.
-- All helper/trigger functions live in the private migration schema.
create or replace function eut_migration.grant_google_owner_admin(p_uid uuid)
returns void
language plpgsql
security definer
set search_path=pg_catalog,auth,public,eut_migration
as $fn$
begin
  if p_uid is null then return; end if;
  if exists (
    select 1
    from auth.users u
    where u.id=p_uid
      and lower(u.email) = 'owner@example.invalid'
      and u.email_confirmed_at is not null
      and exists (
        select 1 from auth.identities i
        where i.user_id=u.id and i.provider='google'
      )
  ) then
    insert into public.user_roles(user_id,role)
    values (p_uid,'admin'::public.app_role)
    on conflict(user_id,role) do nothing;
  end if;
end;
$fn$;

create or replace function eut_migration.on_google_owner_user_change()
returns trigger
language plpgsql security definer
set search_path=pg_catalog,auth,public,eut_migration
as $fn$
begin
  perform eut_migration.grant_google_owner_admin(new.id);
  return new;
end;
$fn$;

create or replace function eut_migration.on_google_owner_identity_change()
returns trigger
language plpgsql security definer
set search_path=pg_catalog,auth,public,eut_migration
as $fn$
begin
  if new.provider='google' then
    perform eut_migration.grant_google_owner_admin(new.user_id);
  end if;
  return new;
end;
$fn$;

drop trigger if exists assign_portal_owner_after_signup on auth.users;
drop trigger if exists assign_portal_owner_after_confirmation on auth.users;
drop trigger if exists eut_assign_owner_on_google_user_change on auth.users;
drop trigger if exists eut_assign_owner_on_google_identity_change on auth.identities;

create trigger eut_assign_owner_on_google_user_change
after insert or update of email,email_confirmed_at on auth.users
for each row execute function eut_migration.on_google_owner_user_change();

create trigger eut_assign_owner_on_google_identity_change
after insert or update of provider,user_id on auth.identities
for each row execute function eut_migration.on_google_owner_identity_change();

-- Previous trigger is obsolete; remove the public privileged function.
drop function if exists public.assign_portal_owner_admin();

revoke all on function eut_migration.grant_google_owner_admin(uuid)
  from public,anon,authenticated;
revoke all on function eut_migration.on_google_owner_user_change()
  from public,anon,authenticated;
revoke all on function eut_migration.on_google_owner_identity_change()
  from public,anon,authenticated;

-- R3 claim inserts must also originate from a Google-authenticated user.
drop policy if exists "Google claimant submits own pending claim" on public.legacy_profile_claims;
create policy "Google claimant submits own pending claim"
on public.legacy_profile_claims
for insert to authenticated
with check (
  (select auth.uid()) = claimant_id
  and status='pendente'
  and review_note is null and reviewed_by is null and reviewed_at is null
  and source_key='wordpress_20261108'
  and exists (
    select 1 from auth.users u
    where u.id=(select auth.uid())
      and u.email_confirmed_at is not null
      and exists(
        select 1 from auth.identities i
        where i.user_id=u.id and i.provider='google'
      )
  )
  and (
    (select count(*) from public.legacy_profile_claims c
      where c.claimant_id=(select auth.uid())
        and c.created_at >= now()-interval '24 hours') < 5
  )
);
