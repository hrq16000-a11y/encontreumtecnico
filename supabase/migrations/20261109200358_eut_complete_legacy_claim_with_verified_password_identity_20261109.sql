create or replace function eut_migration.complete_legacy_claim()
returns trigger
language plpgsql security definer
set search_path = pg_catalog, public, eut_migration
as $function$
declare
  v_profile public.legacy_review_profiles%rowtype;
  v_claimed bigint;
  v_identity_ok boolean;
  v_specialties text[];
begin
  if tg_op <> 'UPDATE' then raise exception 'Unsupported claim operation'; end if;
  if old.status='vinculado' then raise exception 'Linked claims are immutable'; end if;
  if (new.claimant_id,new.wp_post_id,new.source_key,new.claimant_note,new.created_at)
     is distinct from
     (old.claimant_id,old.wp_post_id,old.source_key,old.claimant_note,old.created_at) then
    raise exception 'Claim identity cannot be changed';
  end if;
  if auth.uid() is null or not public.has_role(auth.uid(),'admin'::public.app_role) then
    raise exception 'Administrator session required';
  end if;
  new.reviewed_by := auth.uid();
  new.reviewed_at := now();
  new.updated_at := now();
  if new.status <> 'vinculado' then return new; end if;
  if new.review_note is null or char_length(btrim(new.review_note)) < 20 then
    raise exception 'Record independent identity verification and evidence (20+ characters)';
  end if;

  select * into v_profile
  from public.legacy_review_profiles
  where source_key=new.source_key and wp_post_id=new.wp_post_id
  for update;
  if not found or v_profile.kind <> 'candidate' or v_profile.demo_candidate then
    raise exception 'This legacy profile is ineligible for technician linking';
  end if;

  -- Preserve verified Google-based claims with independent admin evidence,
  -- and add confirmed email/password claims ONLY when claimant email matches
  -- the imported account and an actual confirmation email had been sent.
  select exists (
    select 1 from auth.users u
    join auth.identities i on i.user_id=u.id
    join eut_migration.legacy_accounts a
      on a.source_key=new.source_key and a.wp_user_id=v_profile.wp_user_id
    where u.id=new.claimant_id
      and u.email_confirmed_at is not null
      and lower(coalesce(i.identity_data->>'email',''))=lower(btrim(u.email))
      and (
        (i.provider='google' and coalesce(i.identity_data->>'email_verified','true') <> 'false')
        or (
          i.provider='email'
          and u.confirmation_sent_at is not null
          and u.email_confirmed_at >= u.confirmation_sent_at
          and lower(btrim(a.wp_email))=lower(btrim(u.email))
        )
      )
  ) into v_identity_ok;
  if not v_identity_ok then
    raise exception 'Independent verified identity required to link legacy account';
  end if;

  update eut_migration.legacy_accounts a
  set auth_user_id=new.claimant_id, claim_status='verified'
  where a.source_key=new.source_key and a.wp_user_id=v_profile.wp_user_id
    and (a.auth_user_id is null or a.auth_user_id=new.claimant_id)
  returning a.wp_user_id into v_claimed;
  if v_claimed is null then
    raise exception 'Legacy account already linked or not found';
  end if;

  update eut_migration.account_activation_queue q
  set linked_auth_user_id=new.claimant_id, state='vinculada',linked_at=now()
  where q.source_key=new.source_key and q.wp_user_id=v_profile.wp_user_id
    and q.intended_type='tecnico'
    and (q.linked_auth_user_id is null or q.linked_auth_user_id=new.claimant_id);

  insert into public.profiles(id,full_name)
  values(new.claimant_id,left(v_profile.title,100))
  on conflict(id) do nothing;
  insert into public.user_roles(user_id,role)
  values(new.claimant_id,'tecnico'::public.app_role)
  on conflict(user_id,role) do nothing;

  -- Only explicitly approved services and locations, no invented TI or city.
  select coalesce(array_agg(distinct st.label order by st.label),'{}'::text[])
  into v_specialties
  from public.eut_legacy_profile_services ps
  join public.eut_legacy_profile_management mg
    on mg.source_key=ps.source_key and mg.wp_post_id=ps.wp_post_id
  join public.eut_service_types st on st.slug=ps.service_slug
  join public.eut_service_categories cat on cat.slug=st.category_slug
  where ps.source_key=new.source_key and ps.wp_post_id=new.wp_post_id
    and ps.confirmation_status='confirmado' and mg.service_status='confirmado'
    and st.active and cat.active;

  insert into public.technicians
    (user_id,display_name,specialties,city,region,state_uf,neighborhood,bio,status)
  select new.claimant_id,
    left(coalesce(nullif(btrim(m.corrected_name),''),v_profile.title),80),
    v_specialties,
    case when m.location_status='confirmado'
      then coalesce(m.municipality,'A confirmar') else 'A confirmar' end,
    case when m.location_status='confirmado' then m.neighborhood else null end,
    case when m.location_status='confirmado' then m.state_uf else null end,
    case when m.location_status='confirmado' then m.neighborhood else null end,
    left(coalesce(nullif(btrim(m.public_description),''),v_profile.specialty_title,''),1000),
    'pendente'::public.approval_status
  from public.eut_legacy_profile_management m
  where m.source_key=new.source_key and m.wp_post_id=new.wp_post_id
  on conflict(user_id) do nothing;

  update public.legacy_review_profiles
  set review_status='verified'
  where source_key=new.source_key and wp_post_id=new.wp_post_id;
  return new;
end;
$function$;
revoke all on function eut_migration.complete_legacy_claim() from public,anon,authenticated;
