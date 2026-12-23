-- Presence is an activity signal, not professional verification or guaranteed availability.
-- Contact details and location history are not stored here.
create table if not exists public.eut_technician_presence (
  user_id uuid primary key references auth.users(id) on delete cascade,
  available boolean not null default false,
  last_seen_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint eut_presence_available_requires_heartbeat
    check (available=false or last_seen_at is not null)
);
create index if not exists eut_presence_recent_active_idx
  on public.eut_technician_presence(last_seen_at desc) where available;
alter table public.eut_technician_presence enable row level security;
revoke all on public.eut_technician_presence from public,anon,authenticated;

create or replace function public.eut_set_my_presence(_available boolean)
returns text
language plpgsql security definer set search_path=pg_catalog
as $function$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or eut_migration.confirmed_current_email() is null
    or not exists (
      select 1 from public.user_roles r
      where r.user_id=v_uid and r.role='tecnico'::public.app_role
    ) then
    raise exception 'confirmed technician session required';
  end if;
  if _available is null then raise exception 'presence flag required'; end if;
  -- Only an actual published profile may claim online presence.
  if not exists (
    select 1 from public.technicians t
    where t.user_id=v_uid and t.status='aprovado'::public.approval_status
  ) then
    raise exception 'publish your complete profile before going online';
  end if;

  insert into public.eut_technician_presence
    (user_id,available,last_seen_at,updated_at)
  values (v_uid,_available,case when _available then now() else null end,now())
  on conflict (user_id) do update set
    available=excluded.available,
    last_seen_at=excluded.last_seen_at,
    updated_at=now();
  return case when _available then 'online' else 'offline' end;
end;
$function$;
revoke all on function public.eut_set_my_presence(boolean) from public,anon;
grant execute on function public.eut_set_my_presence(boolean) to authenticated;

create or replace function public.eut_my_presence_is_online()
returns boolean
language sql stable security definer set search_path=pg_catalog
as $function$
select exists (
  select 1
  from public.eut_technician_presence p
  join public.technicians t on t.user_id=p.user_id
  where p.user_id=(select auth.uid())
    and t.status='aprovado'::public.approval_status
    and p.available and p.last_seen_at > now()-interval '3 minutes'
);
$function$;
revoke all on function public.eut_my_presence_is_online() from public,anon;
grant execute on function public.eut_my_presence_is_online() to authenticated;

-- Public returns only IDs of already published technicians (no PII, no phone).
create or replace function public.eut_public_online_technician_ids()
returns table(technician_id uuid)
language sql stable security definer set search_path=pg_catalog
as $function$
  select t.id
  from public.technicians t
  join public.eut_technician_presence p on p.user_id=t.user_id
  where t.status='aprovado'::public.approval_status
    and p.available and p.last_seen_at > now()-interval '3 minutes'
  order by p.last_seen_at desc
  limit 500;
$function$;
revoke all on function public.eut_public_online_technician_ids() from public;
grant execute on function public.eut_public_online_technician_ids() to anon,authenticated;

comment on table public.eut_technician_presence is
 'Only technician-initiated online heartbeat; expires from public visibility after 3 minutes. No coordinates or contact data.';
comment on function public.eut_public_online_technician_ids() is
 'Returns recent-online identifiers only for publicly approved profiles. Does not certify professional quality or guarantee a reply.';
