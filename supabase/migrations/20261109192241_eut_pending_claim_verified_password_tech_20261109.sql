drop policy if exists "Google claimant submits own pending claim" on public.legacy_profile_claims;

create policy "Verified technician or Google submits own pending claim"
on public.legacy_profile_claims
for insert to authenticated
with check (
  claimant_id = (select auth.uid())
  and status = 'pendente'
  and review_note is null
  and reviewed_by is null
  and reviewed_at is null
  and source_key = 'wordpress_20261108'
  and (
    -- Preserve the pre-existing Google verification path.
    coalesce((auth.jwt()->'app_metadata'->'providers') ? 'google', false)
    or (auth.jwt()->'app_metadata'->>'provider') = 'google'
    -- Password accounts must have a verified email before choose_account_type
    -- can assign the "tecnico" role; all claims remain pending for admin review.
    or public.has_role((select auth.uid()), 'tecnico'::public.app_role)
  )
);
