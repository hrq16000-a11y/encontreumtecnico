
-- Encontre um Técnico: owner-provided WhatsApp and payment-gated read.
-- Never add phone to public.technicians or legacy SSR; no client key can read this table.
create table if not exists public.eut_technician_private_contacts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  phone_e164 text not null check (phone_e164 ~ '^\+55[1-9]{2}[2-9][0-9]{7,8}$'),
  allow_paid_contact boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.eut_technician_private_contacts enable row level security;
revoke all on public.eut_technician_private_contacts from public, anon, authenticated;
comment on table public.eut_technician_private_contacts is
'PRIVATE: technician-owned WhatsApp; direct read denied to all browser roles. Never include in SSR, search, JSON-LD, public profiles or app metadata.';

create or replace function public.eut_my_private_contact()
returns jsonb language plpgsql security definer set search_path=pg_catalog
as $fn$
declare
  v_user uuid := auth.uid();
  v_phone text;
  v_allowed boolean;
begin
  if v_user is null or eut_migration.confirmed_current_email() is null or
    not exists(select 1 from public.user_roles r where r.user_id=v_user and r.role='tecnico'::public.app_role)
  then raise exception 'confirmed technician session required'; end if;

  select c.phone_e164,c.allow_paid_contact into v_phone,v_allowed
    from public.eut_technician_private_contacts c where c.user_id=v_user;
  return jsonb_build_object(
    'has_number',v_phone is not null,
    'phone',v_phone,
    'allow_paid_contact',coalesce(v_allowed,false)
  );
end;
$fn$;

create or replace function public.eut_save_my_private_contact(_phone text,_allow_paid_contact boolean)
returns jsonb language plpgsql security definer set search_path=pg_catalog
as $fn$
declare
  v_user uuid := auth.uid();
  v_digits text;
  v_national text;
  v_phone text;
begin
  if v_user is null or eut_migration.confirmed_current_email() is null or
    not exists(select 1 from public.user_roles r where r.user_id=v_user and r.role='tecnico'::public.app_role)
  then raise exception 'confirmed technician session required'; end if;
  if _allow_paid_contact is null then raise exception 'contact sharing preference required'; end if;
  if _phone is null or length(_phone)>40 then raise exception 'invalid Brazilian WhatsApp'; end if;
  v_digits := regexp_replace(_phone,'[^0-9]','','g');
  if left(v_digits,2)='55' and length(v_digits) in (12,13) then
    v_national:=substr(v_digits,3);
  else
    v_national:=v_digits;
  end if;
  if v_national !~ '^[1-9]{2}[2-9][0-9]{7,8}$' then
    raise exception 'provide a valid Brazilian number with area code';
  end if;
  v_phone:='+55'||v_national;

  insert into public.eut_technician_private_contacts(user_id,phone_e164,allow_paid_contact,updated_at)
  values(v_user,v_phone,_allow_paid_contact,now())
  on conflict(user_id) do update set
    phone_e164=excluded.phone_e164,
    allow_paid_contact=excluded.allow_paid_contact,
    updated_at=now();
  return jsonb_build_object('saved',true,'allow_paid_contact',_allow_paid_contact);
end;
$fn$;

create or replace function public.eut_remove_my_private_contact()
returns boolean language plpgsql security definer set search_path=pg_catalog
as $fn$
declare v_user uuid := auth.uid();
begin
  if v_user is null or eut_migration.confirmed_current_email() is null or
    not exists(select 1 from public.user_roles r where r.user_id=v_user and r.role='tecnico'::public.app_role)
  then raise exception 'confirmed technician session required'; end if;
  delete from public.eut_technician_private_contacts where user_id=v_user;
  return true;
end;
$fn$;

-- A customer's purchase entitlement can only be written by a trusted payment
-- webhook in a separate future integration. This RPC cannot forge a purchase.
create or replace function public.eut_reveal_paid_technician_contact(_technician_id uuid)
returns jsonb language plpgsql security definer set search_path=pg_catalog
as $fn$
declare
  v_client uuid := auth.uid();
  v_phone text;
begin
  if v_client is null or eut_migration.confirmed_current_email() is null or
    not exists(select 1 from public.user_roles r where r.user_id=v_client and r.role='cliente'::public.app_role)
  then raise exception 'confirmed client login required'; end if;
  if _technician_id is null then return jsonb_build_object('status','indisponivel'); end if;

  if not exists (
    select 1 from public.eut_contact_entitlements e
    where e.client_id=v_client and e.technician_id=_technician_id
      and e.paid_at is not null and e.payment_reference is not null
  ) then
    return jsonb_build_object('status','pagamento_nao_confirmado');
  end if;

  select c.phone_e164 into v_phone
  from public.technicians t
  join public.eut_technician_private_contacts c on c.user_id=t.user_id
  where t.id=_technician_id and t.status='aprovado'::public.approval_status
    and c.allow_paid_contact and c.phone_e164 is not null;

  if v_phone is null then return jsonb_build_object('status','contato_indisponivel'); end if;
  return jsonb_build_object('status','liberado','phone',v_phone);
end;
$fn$;

create or replace function public.eut_contact_access_quote(_technician_id uuid)
returns jsonb language plpgsql security definer set search_path=pg_catalog
as $fn$
declare
  v_client uuid := auth.uid();
  v_clock timestamp := now() at time zone 'America/Sao_Paulo';
  v_standard boolean;
  v_count integer;
  v_contact_ready boolean;
begin
  if v_client is null or eut_migration.confirmed_current_email() is null
     or not exists (
       select 1 from public.user_roles r
       where r.user_id=v_client and r.role='cliente'::public.app_role
     ) then raise exception 'confirmed client login required'; end if;
  if _technician_id is null or not exists (
    select 1 from public.technicians t
    where t.id=_technician_id and t.status='aprovado'::public.approval_status
  ) then raise exception 'professional profile unavailable'; end if;

  v_contact_ready := exists (
    select 1 from public.technicians t
    join public.eut_technician_private_contacts c on c.user_id=t.user_id
    where t.id=_technician_id and t.status='aprovado'::public.approval_status
      and c.allow_paid_contact and c.phone_e164 is not null
  );
  v_standard := v_clock::time>=time '09:00' and v_clock::time<time '18:00';
  select count(*)::integer into v_count
    from public.eut_contact_entitlements e
    where e.client_id=v_client and e.access_date=v_clock::date;

  return jsonb_build_object(
    'status',case when v_count>=2 then 'limite_diario_atingido'
       when not v_contact_ready then 'contato_indisponivel'
       else 'aguardando_integracao_pagamento' end,
    'price_cents',case when v_standard then 999 else 2999 end,
    'currency','BRL',
    'timezone','America/Sao_Paulo',
    'commercial_hours','09:00-18:00',
    'contacts_per_purchase',1,
    'daily_max_contacts',2,
    'contacts_accessed_today',v_count,
    'contacts_remaining_today',greatest(0,2-v_count),
    'contact_ready',v_contact_ready,
    'payment_available',false,
    'contact_released',false
  );
end;
$fn$;

revoke all on function public.eut_my_private_contact() from public,anon;
revoke all on function public.eut_save_my_private_contact(text,boolean) from public,anon;
revoke all on function public.eut_remove_my_private_contact() from public,anon;
revoke all on function public.eut_reveal_paid_technician_contact(uuid) from public,anon;
revoke all on function public.eut_contact_access_quote(uuid) from public,anon;
grant execute on function public.eut_my_private_contact() to authenticated;
grant execute on function public.eut_save_my_private_contact(text,boolean) to authenticated;
grant execute on function public.eut_remove_my_private_contact() to authenticated;
grant execute on function public.eut_reveal_paid_technician_contact(uuid) to authenticated;
grant execute on function public.eut_contact_access_quote(uuid) to authenticated;

comment on function public.eut_reveal_paid_technician_contact(uuid) is
'Returns an opted-in professional phone only to a confirmed client with a matching trusted paid entitlement. No client can insert entitlements.';
