create or replace function public.eut_my_legacy_candidate_profiles()
returns table(wp_post_id bigint, display_name text)
language sql stable security definer
set search_path = pg_catalog
as $function$
  select d.wp_post_id, left(d.title, 120)::text
  from auth.users u
  join eut_migration.legacy_accounts a
    on lower(btrim(a.wp_email)) = lower(btrim(u.email))
  join eut_migration.legacy_directory d
    on d.source_key = a.source_key and d.wp_user_id = a.wp_user_id
  left join public.eut_legacy_profile_management m
    on m.source_key = d.source_key and m.wp_post_id = d.wp_post_id
  where u.id = (select auth.uid())
    and u.email_confirmed_at is not null
    and u.email is not null
    and d.kind = 'candidate'
    and d.source_status = 'publish'
    and d.source_approved = true
    and (m.record_state is null or m.record_state <> 'excluido')
    and exists (
      select 1 from public.user_roles r
      where r.user_id = u.id and r.role = 'tecnico'::public.app_role
    )
  order by d.wp_post_id
  limit 25;
$function$;
revoke all on function public.eut_my_legacy_candidate_profiles() from public, anon;
grant execute on function public.eut_my_legacy_candidate_profiles() to authenticated;
comment on function public.eut_my_legacy_candidate_profiles() is 'Returns up to 25 published, non-excluded legacy candidate profile references for the confirmed current email and technician role. The claim remains subject to admin review.';
