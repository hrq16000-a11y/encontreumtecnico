
create table if not exists public.legacy_profile_claims (
 id uuid primary key default gen_random_uuid(),
 source_key text not null default 'wordpress_20261108' check (source_key = 'wordpress_20261108'),
 wp_post_id bigint not null,
 claimant_id uuid not null references auth.users(id) on delete cascade,
 claimant_note text not null default '' check (char_length(claimant_note) <= 500),
 status text not null default 'pendente'
   check (status in ('pendente','em_analise','rejeitado','vinculado')),
 review_note text check (review_note is null or char_length(review_note)<=600),
 reviewed_by uuid references auth.users(id),
 reviewed_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 constraint legacy_claim_profile_fk
   foreign key(source_key,wp_post_id)
   references public.legacy_review_profiles(source_key,wp_post_id),
 constraint legacy_claim_owner_unique unique(claimant_id,source_key,wp_post_id)
);
create index if not exists legacy_claims_user_created
  on public.legacy_profile_claims(claimant_id,created_at desc);
create index if not exists legacy_claims_status_created
  on public.legacy_profile_claims(status,created_at desc);
create unique index if not exists legacy_claims_one_verified_per_profile
  on public.legacy_profile_claims(source_key,wp_post_id)
  where status='vinculado';
alter table public.legacy_profile_claims enable row level security;
revoke all on public.legacy_profile_claims from public, anon, authenticated;
grant select,insert on public.legacy_profile_claims to authenticated;
grant update(status,review_note) on public.legacy_profile_claims to authenticated;

create policy "Claimant sees own and admin sees all claims"
  on public.legacy_profile_claims for select to authenticated
  using ((select auth.uid())=claimant_id
    or (select public.has_role((select auth.uid()),'admin'::public.app_role)));
create policy "Google claimant submits own pending claim"
  on public.legacy_profile_claims for insert to authenticated
  with check (
    (select auth.uid())=claimant_id
    and status='pendente'
    and review_note is null and reviewed_by is null and reviewed_at is null
    and source_key='wordpress_20261108'
    and (
      (select count(*) from public.legacy_profile_claims c
        where c.claimant_id=(select auth.uid())
        and c.created_at >= now()-interval '24 hours') < 5
    )
  );
create policy "Only admin updates review status"
  on public.legacy_profile_claims for update to authenticated
  using ((select public.has_role((select auth.uid()),'admin'::public.app_role)))
  with check ((select public.has_role((select auth.uid()),'admin'::public.app_role)));

create or replace function eut_migration.complete_legacy_claim()
returns trigger language plpgsql security definer
set search_path=pg_catalog, public, eut_migration
as $$
declare
 v_profile public.legacy_review_profiles%rowtype;
 v_claimed bigint;
 v_google_ok boolean;
 v_city text;
 v_specialties text[];
begin
 if tg_op <> 'UPDATE' then
   raise exception 'Unsupported claim operation';
 end if;
 if old.status='vinculado' then
   raise exception 'Linked claims are immutable';
 end if;
 if (new.claimant_id, new.wp_post_id, new.source_key, new.claimant_note, new.created_at)
    is distinct from (old.claimant_id, old.wp_post_id, old.source_key, old.claimant_note, old.created_at) then
   raise exception 'Claim identity cannot be changed';
 end if;
 if auth.uid() is null
    or not public.has_role(auth.uid(),'admin'::public.app_role) then
   raise exception 'Administrator session required';
 end if;
 new.reviewed_by := auth.uid();
 new.reviewed_at := now();
 new.updated_at := now();

 if new.status <> 'vinculado' then
   return new;
 end if;

 if new.review_note is null or char_length(btrim(new.review_note)) < 20 then
   raise exception 'Record independent identity verification and evidence (20+ characters)';
 end if;

 select * into v_profile from public.legacy_review_profiles
 where source_key=new.source_key and wp_post_id=new.wp_post_id
 for update;
 if not found or v_profile.kind <> 'candidate' or v_profile.demo_candidate then
   raise exception 'This legacy profile is ineligible for technician linking';
 end if;

 select exists(
   select 1 from auth.users u
   join auth.identities i on i.user_id=u.id and i.provider='google'
   where u.id=new.claimant_id and u.email_confirmed_at is not null
 ) into v_google_ok;
 if not v_google_ok then
   raise exception 'Claimant must have verified Google identity';
 end if;

 update eut_migration.legacy_accounts a
 set auth_user_id=new.claimant_id, claim_status='verified'
 where a.source_key=new.source_key
   and a.wp_user_id=v_profile.wp_user_id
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

 v_city := coalesce(nullif(btrim(v_profile.location1),''),
   nullif(btrim(v_profile.location2),''),
   nullif(btrim(v_profile.location3),''),'A confirmar');
 v_specialties := case
   when nullif(btrim(v_profile.specialty_title),'') is null then '{}'::text[]
   else array[left(btrim(v_profile.specialty_title),100)] end;

 insert into public.technicians
   (user_id,display_name,specialties,city,region,bio,status)
 values
   (new.claimant_id,left(v_profile.title,80),v_specialties,
    left(v_city,80),null,
    left(coalesce(v_profile.specialty_title,''),1000),
    'pendente'::public.approval_status)
 on conflict(user_id) do nothing;

 update public.legacy_review_profiles
 set review_status='verified'
 where source_key=new.source_key and wp_post_id=new.wp_post_id;

 return new;
end;$$;
revoke all on function eut_migration.complete_legacy_claim() from public,anon,authenticated;
drop trigger if exists legacy_claim_review on public.legacy_profile_claims;
create trigger legacy_claim_review before update on public.legacy_profile_claims
for each row execute function eut_migration.complete_legacy_claim();
