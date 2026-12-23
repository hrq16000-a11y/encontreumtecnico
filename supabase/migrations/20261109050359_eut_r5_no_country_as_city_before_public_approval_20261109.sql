
-- Protect all approvals from country-only and placeholder cities.
create or replace function eut_migration.guard_technician_approval()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog,public
as $body$
declare
  v_city text;
begin
  if new.status='aprovado'::public.approval_status then
    v_city := lower(btrim(coalesce(new.city,'')));
    if length(v_city)<2 or length(v_city)>100
       or v_city in ('brasil','brazil','a confirmar','não informado','nao informado','não definida','nao definida','unknown','undefined','null','country','n/a','-')
       or v_city ~ '^[0-9[:space:]]+$' then
      raise exception 'Municipality must be confirmed before approving technician';
    end if;
    if coalesce(cardinality(new.specialties),0)=0 then
      raise exception 'At least one reviewed specialty is required before approving technician';
    end if;
  end if;
  return new;
end
$body$;
revoke all on function eut_migration.guard_technician_approval() from public,anon,authenticated;

drop trigger if exists eut_technician_approval_quality on public.technicians;
create trigger eut_technician_approval_quality
before insert or update of status,city,specialties
on public.technicians
for each row execute function eut_migration.guard_technician_approval();

-- Restore a WordPress claimant WITHOUT turning a country into a municipality.
-- The claim itself is not a municipality verification.
create or replace function eut_migration.complete_legacy_claim()
returns trigger language plpgsql security definer
set search_path=pg_catalog,public,eut_migration
as $body$
declare
 v_profile public.legacy_review_profiles%rowtype;
 v_claimed bigint;
 v_google_ok boolean;
 v_specialties text[];
begin
 if tg_op <> 'UPDATE' then
   raise exception 'Unsupported claim operation';
 end if;
 if old.status='vinculado' then
   raise exception 'Linked claims are immutable';
 end if;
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
 select * into v_profile from public.legacy_review_profiles
 where source_key=new.source_key and wp_post_id=new.wp_post_id for update;
 if not found or v_profile.kind <> 'candidate' or v_profile.demo_candidate then
   raise exception 'This legacy profile is ineligible for technician linking';
 end if;
 select exists(
  select 1 from auth.users u
  join auth.identities i on i.user_id=u.id
   and i.provider='google' and lower(coalesce(i.identity_data->>'email',''))=lower(u.email)
  where u.id=new.claimant_id and u.email_confirmed_at is not null
 ) into v_google_ok;
 if not v_google_ok then
   raise exception 'Claimant must have verified Google identity';
 end if;
 update eut_migration.legacy_accounts a
 set auth_user_id=new.claimant_id,claim_status='verified'
 where a.source_key=new.source_key and a.wp_user_id=v_profile.wp_user_id
   and (a.auth_user_id is null or a.auth_user_id=new.claimant_id)
 returning a.wp_user_id into v_claimed;
 if v_claimed is null then
   raise exception 'Legacy account already linked or not found';
 end if;
 insert into public.profiles(id,full_name)
 values(new.claimant_id,left(v_profile.title,100))
 on conflict(id) do nothing;
 insert into public.user_roles(user_id,role)
 values(new.claimant_id,'tecnico'::public.app_role)
 on conflict(user_id,role) do nothing;

 -- WordPress country-only values are NOT a municipality; all legacy cities
 -- require review before public approval. Preserve taxonomy as source specialty.
 v_specialties := case
   when cardinality(v_profile.wp_sector_tags)>0 then v_profile.wp_sector_tags
   when nullif(btrim(v_profile.specialty_title),'') is not null
     then array[left(btrim(v_profile.specialty_title),100)]
   else '{}'::text[] end;

 insert into public.technicians
 (user_id,display_name,specialties,city,region,bio,status)
 values(new.claimant_id,left(v_profile.title,80),
   v_specialties,'A confirmar',null,
   left(coalesce(v_profile.specialty_title,''),1000),
   'pendente'::public.approval_status)
 on conflict(user_id) do nothing;
 update public.legacy_review_profiles
 set review_status='verified'
 where source_key=new.source_key and wp_post_id=new.wp_post_id;
 return new;
end;
$body$;
revoke all on function eut_migration.complete_legacy_claim()
  from public,anon,authenticated;
