alter table public.technicians
  add column if not exists service_slugs text[] not null default '{}'::text[];
alter table public.technicians
  add constraint eut_technician_service_slugs_limit
  check (cardinality(service_slugs) <= 64);

create or replace function public.eut_validate_technician_services()
returns trigger
language plpgsql security invoker
set search_path = pg_catalog, public
as $function$
declare
  v_slug text;
  v_category text;
begin
  if cardinality(new.service_slugs) > 64 then
    raise exception 'too many technician services' using errcode='23514';
  end if;
  if exists (
    select 1 from unnest(new.service_slugs) slug
    where slug is null or length(btrim(slug)) < 2
  ) then
    raise exception 'invalid technician service' using errcode='23514';
  end if;
  if cardinality(new.service_slugs) <> (select count(distinct slug) from unnest(new.service_slugs) slug) then
    raise exception 'duplicate technician service' using errcode='23514';
  end if;
  for v_slug in select unnest(new.service_slugs) loop
    select s.category_slug into v_category
      from public.eut_service_types s
      join public.eut_service_categories c on c.slug=s.category_slug
      where s.slug=v_slug and s.active and c.active;
    if v_category is null or not (v_category=any(new.specialties)) then
      raise exception 'service must be active and belong to one selected category' using errcode='23514';
    end if;
    v_category:=null;
  end loop;
  return new;
end;
$function$;
drop trigger if exists eut_check_technician_services on public.technicians;
create trigger eut_check_technician_services
before insert or update of service_slugs,specialties
on public.technicians
for each row
execute function public.eut_validate_technician_services();

comment on column public.technicians.service_slugs is
'Owner-declared specific service slugs. Never copied from unverified WordPress taxonomy. Visible only when technician status is approved by RLS.';
