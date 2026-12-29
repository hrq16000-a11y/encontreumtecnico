
-- R4 security fix: remove recursive self-reference from INSERT RLS policy.
-- Keep submission quota in a private, non-exposed BEFORE INSERT trigger.
create or replace function eut_migration.guard_legacy_claim_submission()
returns trigger
language plpgsql security definer
set search_path=pg_catalog,public,eut_migration
as $fn$
begin
  if new.claimant_id is null then
    raise exception 'claimant required';
  end if;
  -- Do not let clients backdate requests to evade the 24-hour quota.
  new.created_at := now();
  new.updated_at := now();

  -- Serialize per claimant so simultaneous inserts cannot bypass the limit.
  perform pg_advisory_xact_lock(hashtext(new.claimant_id::text));

  if (select count(*)
      from public.legacy_profile_claims c
      where c.claimant_id=new.claimant_id
        and c.created_at >= now()-interval '24 hours') >= 5 then
    raise exception 'Daily limit for profile requests reached';
  end if;
  return new;
end;
$fn$;

drop trigger if exists eut_claim_insert_quota on public.legacy_profile_claims;
create trigger eut_claim_insert_quota before insert on public.legacy_profile_claims
for each row execute function eut_migration.guard_legacy_claim_submission();

revoke all on function eut_migration.guard_legacy_claim_submission()
 from public,anon,authenticated;

drop policy if exists "Google claimant submits own pending claim" on public.legacy_profile_claims;
create policy "Google claimant submits own pending claim"
on public.legacy_profile_claims for insert to authenticated
with check (
  (select auth.uid())=claimant_id
  and status='pendente'
  and review_note is null
  and reviewed_by is null
  and reviewed_at is null
  and source_key='wordpress_20261108'
  and (
    coalesce(((select auth.jwt())->'app_metadata'->'providers') ? 'google',false)
    or ((select auth.jwt())->'app_metadata'->>'provider') = 'google'
  )
);
