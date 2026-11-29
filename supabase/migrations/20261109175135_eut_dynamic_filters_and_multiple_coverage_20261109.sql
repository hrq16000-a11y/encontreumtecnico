
-- Support Brazilian UF and neighborhood on verified live technicians.
-- Nullable to avoid changing pending records or assuming their locations.
alter table public.technicians
add column if not exists state_uf text check (state_uf is null or state_uf in
 ('AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA',
  'PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO')),
add column if not exists neighborhood text
 check (neighborhood is null or char_length(btrim(neighborhood)) between 2 and 100);

-- Locations of legacy technicians can include SEVERAL verified operating areas.
-- They remain restricted to administrator review; no public geographical claims.
create table if not exists public.eut_legacy_service_areas (
 source_key text not null,
 wp_post_id bigint not null,
 state_uf text not null check (state_uf in
 ('AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA',
  'PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO')),
 municipality text not null check (
   char_length(btrim(municipality)) between 2 and 100
   and lower(btrim(municipality)) not in
     ('brasil','brazil','a confirmar','unknown','não informado','nao informado')),
 neighborhood text not null default '',
 status text not null default 'pendente' check(status in ('pendente','confirmado')),
 evidence text not null default '' check(char_length(evidence)<=500),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 updated_by uuid references auth.users(id),
 primary key (source_key,wp_post_id,state_uf,municipality,neighborhood),
 foreign key(source_key,wp_post_id)
   references public.eut_legacy_profile_management(source_key,wp_post_id) on delete restrict,
 check (char_length(neighborhood)<=100),
 check (status<>'confirmado' or char_length(btrim(evidence))>=12)
);
alter table public.eut_legacy_service_areas enable row level security;
revoke all on public.eut_legacy_service_areas from public,anon,authenticated;
grant select,insert,delete on public.eut_legacy_service_areas to authenticated;
grant update(status,evidence) on public.eut_legacy_service_areas to authenticated;

create policy "EUT admin reads legacy coverage"
 on public.eut_legacy_service_areas for select to authenticated
 using ((select public.has_role((select auth.uid()),'admin'::public.app_role)));
create policy "EUT admin creates legacy coverage"
 on public.eut_legacy_service_areas for insert to authenticated
 with check ((select public.has_role((select auth.uid()),'admin'::public.app_role)));
create policy "EUT admin edits legacy coverage"
 on public.eut_legacy_service_areas for update to authenticated
 using ((select public.has_role((select auth.uid()),'admin'::public.app_role)))
 with check ((select public.has_role((select auth.uid()),'admin'::public.app_role)));
create policy "EUT admin removes legacy coverage"
 on public.eut_legacy_service_areas for delete to authenticated
 using ((select public.has_role((select auth.uid()),'admin'::public.app_role)));

create or replace function eut_migration.guard_legacy_service_area()
returns trigger
language plpgsql security definer
set search_path=pg_catalog,public,eut_migration
as $guard$
declare v_demo boolean;
begin
 select demo_candidate into v_demo
 from public.legacy_review_profiles
 where source_key=new.source_key and wp_post_id=new.wp_post_id and kind='candidate';
 if not found or v_demo then
   raise exception 'Historical service areas require a real technician profile';
 end if;
 if new.status='confirmado' and char_length(btrim(new.evidence))<12 then
   raise exception 'An independent verification record is required';
 end if;
 new.updated_by:=auth.uid();
 new.updated_at:=now();
 return new;
end
$guard$;
revoke all on function eut_migration.guard_legacy_service_area() from public,anon,authenticated;
create trigger eut_guard_legacy_service_area before insert or update
 on public.eut_legacy_service_areas
 for each row execute function eut_migration.guard_legacy_service_area();

create index if not exists eut_legacy_service_areas_lookup
 on public.eut_legacy_service_areas(state_uf,municipality,status);
create index if not exists eut_technicians_state_city
 on public.technicians(state_uf,city) where status='aprovado'::public.approval_status;

-- Nothing is backfilled: historical cities/coverage require actual review.
