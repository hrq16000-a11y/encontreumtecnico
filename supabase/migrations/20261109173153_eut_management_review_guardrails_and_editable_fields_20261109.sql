
-- Editable corrections and audit constraints. Historical WP source rows remain immutable.
alter table public.eut_legacy_profile_management
  add column if not exists corrected_name text
    check(corrected_name is null or char_length(btrim(corrected_name)) between 3 and 100),
  add column if not exists public_description text not null default ''
    check(char_length(public_description)<=1500),
  add column if not exists coverage_notes text not null default ''
    check(char_length(coverage_notes)<=400);
grant update(corrected_name,public_description,coverage_notes)
on public.eut_legacy_profile_management to authenticated;

grant delete on public.eut_legacy_profile_services to authenticated;
create policy "Admin can remove mistaken historical service assignments"
on public.eut_legacy_profile_services for delete to authenticated
using ((select public.has_role((select auth.uid()),'admin'::public.app_role)));

create or replace function eut_migration.guard_managed_technician()
returns trigger language plpgsql security definer
set search_path=pg_catalog,public,eut_migration
as $guard$
declare
 is_demo boolean;
 confirmed_services integer;
begin
 select demo_candidate into is_demo from public.legacy_review_profiles
 where source_key=new.source_key and wp_post_id=new.wp_post_id
 and kind='candidate';
 if not found then raise exception 'Only legacy technicians can be managed'; end if;

 if is_demo and new.record_state<>'excluido' then
   raise exception 'Demonstration profiles cannot be activated';
 end if;

 select count(*) into confirmed_services
 from public.eut_legacy_profile_services
 where source_key=new.source_key
   and wp_post_id=new.wp_post_id
   and confirmation_status='confirmado';

 if new.service_status='confirmado' and confirmed_services=0 then
   raise exception 'Confirm at least one specific service before marking classification verified';
 end if;

 if new.record_state='pronto_para_validacao' and (
   new.location_status<>'confirmado' or new.service_status<>'confirmado'
   or confirmed_services=0 or is_demo
 ) then
   raise exception 'Technician requires verified municipality, specific service and non-demo identity before becoming ready';
 end if;
 new.updated_at=now();
 new.updated_by=auth.uid();
 return new;
end;
$guard$;

create or replace function eut_migration.guard_profile_service()
returns trigger language plpgsql security definer
set search_path=pg_catalog,public,eut_migration
as $guard$
declare
 is_demo boolean;
 service_active boolean;
begin
 select d.demo_candidate into is_demo
 from public.legacy_review_profiles d
 where d.source_key=new.source_key and d.wp_post_id=new.wp_post_id
 and d.kind='candidate';
 if not found or is_demo then
   raise exception 'Cannot assign services to a demonstration or non-technician record';
 end if;

 select (s.active and c.active) into service_active
 from public.eut_service_types s join public.eut_service_categories c
 on c.slug=s.category_slug where s.slug=new.service_slug;
 if new.confirmation_status='confirmado' and not coalesce(service_active,false) then
   raise exception 'Cannot verify a disabled or missing service';
 end if;
 new.updated_at=now();
 new.updated_by=auth.uid();
 return new;
end;
$guard$;

drop trigger if exists eut_before_manage_profile on public.eut_legacy_profile_management;
create trigger eut_before_manage_profile before insert or update
on public.eut_legacy_profile_management
for each row execute function eut_migration.guard_managed_technician();

drop trigger if exists eut_before_manage_service on public.eut_legacy_profile_services;
create trigger eut_before_manage_service before insert or update
on public.eut_legacy_profile_services
for each row execute function eut_migration.guard_profile_service();

revoke all on function eut_migration.guard_managed_technician() from public,anon,authenticated;
revoke all on function eut_migration.guard_profile_service() from public,anon,authenticated;
