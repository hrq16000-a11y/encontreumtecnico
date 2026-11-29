
-- P0: O fluxo antigo permitia a todo prestador ler as solicitações abertas,
-- inclusive descrições com endereços/telefones digitados pelo cliente.
-- Até existir confirmação real de pagamento, a solicitação é privada.
drop policy if exists "Technician reads assigned or open" on public.service_requests;

create or replace function public.set_request_status(
  _id uuid, _status public.request_status
) returns void
language plpgsql security definer
set search_path=pg_catalog
as $function$
declare
  v_client uuid := auth.uid();
  v_updated integer;
begin
  if v_client is null then raise exception 'authentication required'; end if;
  -- A plataforma vende acesso ao contato; não faz dispatch ou aceite de serviço.
  -- Pedidos antigos continuam armazenados, mas técnicos não os acessam sem compra.
  if _status <> 'cancelada'::public.request_status then
    raise exception 'technician dispatch unavailable: paid contact access not yet enabled';
  end if;
  update public.service_requests
  set status='cancelada'::public.request_status, updated_at=now()
  where id=_id and client_id=v_client
    and status in ('aberta'::public.request_status,'aceita'::public.request_status);
  get diagnostics v_updated = row_count;
  if v_updated<>1 then raise exception 'request cannot be cancelled'; end if;
end;
$function$;
revoke all on function public.set_request_status(uuid,public.request_status) from public,anon;
grant execute on function public.set_request_status(uuid,public.request_status) to authenticated;

comment on function public.set_request_status(uuid,public.request_status) is
'Only client-initiated cancellation. Technician assignment, dispatch and acceptance are disabled until a real paid access design is integrated.';

-- Future payment processor may populate this private ledger only after a verified
-- webhook. No browser or anonymous INSERT/UPDATE/SELECT is permitted.
create table if not exists public.eut_contact_entitlements (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references auth.users(id) on delete cascade,
  technician_id uuid not null references public.technicians(id) on delete cascade,
  access_date date not null,
  daily_slot smallint not null check(daily_slot between 1 and 2),
  payment_reference text not null unique,
  price_cents integer not null check(price_cents in (999,2999)),
  paid_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (client_id, access_date, daily_slot),
  unique (client_id, access_date, technician_id)
);
alter table public.eut_contact_entitlements enable row level security;
revoke all on public.eut_contact_entitlements from public, anon, authenticated;
create index if not exists eut_entitlements_technician_idx
  on public.eut_contact_entitlements(technician_id,access_date);

create or replace function public.eut_contact_access_quote(_technician_id uuid)
returns jsonb
language plpgsql security definer
set search_path=pg_catalog
as $function$
declare
  v_client uuid := auth.uid();
  v_clock timestamp := now() at time zone 'America/Sao_Paulo';
  v_standard boolean;
  v_count integer;
begin
  if v_client is null or eut_migration.confirmed_current_email() is null
     or not exists (
       select 1 from public.user_roles r
       where r.user_id=v_client and r.role='cliente'::public.app_role
     ) then
    raise exception 'confirmed client login required';
  end if;
  if _technician_id is null or not exists (
    select 1 from public.technicians t
    where t.id=_technician_id and t.status='aprovado'::public.approval_status
  ) then
    raise exception 'professional profile unavailable';
  end if;
  -- Sao Paulo local calendar and fixed commercial interval [09:00,18:00).
  -- Price is informative until checkout provider confirms a transaction.
  v_standard := v_clock::time >= time '09:00' and v_clock::time < time '18:00';
  select count(*)::integer into v_count from public.eut_contact_entitlements e
    where e.client_id=v_client and e.access_date=v_clock::date;
  return jsonb_build_object(
    'status',case when v_count<2 then 'aguardando_integracao_pagamento' else 'limite_diario_atingido' end,
    'price_cents', case when v_standard then 999 else 2999 end,
    'currency','BRL',
    'timezone','America/Sao_Paulo',
    'commercial_hours','09:00-18:00',
    'contacts_per_purchase',1,
    'daily_max_contacts',2,
    'contacts_accessed_today',v_count,
    'contacts_remaining_today',greatest(0,2-v_count),
    'payment_available',false,
    'contact_released',false
  );
end;
$function$;
revoke all on function public.eut_contact_access_quote(uuid) from public,anon;
grant execute on function public.eut_contact_access_quote(uuid) to authenticated;
comment on function public.eut_contact_access_quote(uuid) is
'Informational Brazilian time quote only. Never authorizes payment, contact release, or a service contract.';
