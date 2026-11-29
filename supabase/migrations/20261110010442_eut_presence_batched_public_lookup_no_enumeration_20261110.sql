-- Restrict status queries to the published technician IDs already shown in a search page.
-- Avoid a public API that enumerates all currently connected technicians.
create or replace function public.eut_online_published_ids(_technician_ids uuid[])
returns table(technician_id uuid)
language plpgsql stable security definer set search_path=pg_catalog
as $fn$
begin
  if _technician_ids is null or cardinality(_technician_ids)>200 then
    raise exception 'invalid public presence lookup';
  end if;
  return query
    select t.id
    from public.technicians t
    join public.eut_technician_presence p on p.user_id=t.user_id
    where t.id=any(_technician_ids)
      and t.status='aprovado'::public.approval_status
      and p.available and p.last_seen_at>now()-interval '3 minutes';
end;
$fn$;
revoke all on function public.eut_online_published_ids(uuid[]) from public;
grant execute on function public.eut_online_published_ids(uuid[]) to anon,authenticated;
revoke all on function public.eut_public_online_technician_ids() from anon,authenticated;
comment on function public.eut_online_published_ids(uuid[]) is
'At most 200 IDs of already published technicians; returns only online IDs within three-minute heartbeat TTL.';
