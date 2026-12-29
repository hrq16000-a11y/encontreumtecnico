
-- R4 permission-compatible policy: rely on Supabase-signed app_metadata,
-- NOT an inaccessible auth.users SELECT and NEVER raw_user_meta_data.
drop policy if exists "Google claimant submits own pending claim" on public.legacy_profile_claims;
create policy "Google claimant submits own pending claim"
on public.legacy_profile_claims for insert to authenticated
with check (
  (select auth.uid()) = claimant_id
  and status='pendente'
  and review_note is null and reviewed_by is null and reviewed_at is null
  and source_key='wordpress_20261108'
  and (
    coalesce(((select auth.jwt())->'app_metadata'->'providers') ? 'google',false)
    or ((select auth.jwt())->'app_metadata'->>'provider') = 'google'
  )
  and (
    (select count(*) from public.legacy_profile_claims c
      where c.claimant_id=(select auth.uid())
      and c.created_at >= now()-interval '24 hours') < 5
  )
);
