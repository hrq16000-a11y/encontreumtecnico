-- EUT referrals: voluntary, not a condition for remaining public.
-- No telephone, IP, GPS, or client contact information is stored or returned.
create table if not exists public.eut_technician_invite_codes (
  technician_user_id uuid primary key references auth.users(id) on delete cascade,
  code text not null unique check (code ~ '^[0-9a-f]{32}$'),
  created_at timestamptz not null default now()
);
create table if not exists public.eut_technician_referrals (
  invited_user_id uuid primary key references auth.users(id) on delete cascade,
  inviter_user_id uuid not null references auth.users(id) on delete cascade,
  invited_at timestamptz not null default now(),
  constraint eut_no_self_referrals check (invited_user_id <> inviter_user_id)
);
create index if not exists eut_referrals_inviter_idx
  on public.eut_technician_referrals (inviter_user_id, invited_at desc);

alter table public.eut_technician_invite_codes enable row level security;
alter table public.eut_technician_referrals enable row level security;
revoke all on public.eut_technician_invite_codes from public,anon,authenticated;
revoke all on public.eut_technician_referrals from public,anon,authenticated;

create or replace function public.eut_my_referral_dashboard()
returns jsonb
language plpgsql security definer
set search_path=pg_catalog
as $function$
declare
  v_user uuid := auth.uid();
  v_code text;
  v_invited integer := 0;
  v_public_profiles integer := 0;
  v_published boolean := false;
  v_online boolean := false;
begin
  if v_user is null or eut_migration.confirmed_current_email() is null
     or not exists (
        select 1 from public.user_roles r
        where r.user_id=v_user and r.role='tecnico'::public.app_role
     ) then
    raise exception 'confirmed technician account required';
  end if;

  insert into public.eut_technician_invite_codes (technician_user_id,code)
    values(v_user,replace(gen_random_uuid()::text,'-',''))
    on conflict (technician_user_id) do nothing;
  select code into v_code from public.eut_technician_invite_codes
    where technician_user_id=v_user;
  select count(*)::integer, count(t.id)::integer
    into v_invited,v_public_profiles
    from public.eut_technician_referrals r
    left join public.technicians t
      on t.user_id=r.invited_user_id and t.status='aprovado'::public.approval_status
    where r.inviter_user_id=v_user;
  select exists (
    select 1 from public.technicians t
    where t.user_id=v_user and t.status='aprovado'::public.approval_status
  ) into v_published;
  select exists (
    select 1 from public.eut_technician_presence p
    where p.user_id=v_user and p.available
      and p.last_seen_at>now()-interval '3 minutes'
      and v_published
  ) into v_online;
  return jsonb_build_object(
    'code',v_code,
    'invited_accounts',v_invited,
    'invited_public_profiles',v_public_profiles,
    'profile_published',v_published,
    'online_recent',v_online
  );
end;
$function$;

create or replace function public.eut_accept_technician_invite(_code text)
returns text
language plpgsql security definer
set search_path=pg_catalog
as $function$
declare
  v_user uuid := auth.uid();
  v_inviter uuid;
  v_prior uuid;
begin
  if v_user is null or eut_migration.confirmed_current_email() is null
     or not exists (
       select 1 from public.user_roles r
       where r.user_id=v_user and r.role='tecnico'::public.app_role
     ) then
    raise exception 'confirmed technician account required';
  end if;
  if _code is null or _code !~ '^[0-9a-f]{32}$' then
    return 'codigo_invalido';
  end if;
  -- Older accounts cannot retrospectively reassign old enrollments to a referrer.
  if not exists(
    select 1 from auth.users u where u.id=v_user
      and u.created_at >= now()-interval '30 days'
  ) then
    return 'prazo_encerrado';
  end if;
  select c.technician_user_id into v_inviter
    from public.eut_technician_invite_codes c where c.code=_code;
  if v_inviter is null then return 'codigo_invalido'; end if;
  if v_inviter=v_user then return 'autoindicacao_bloqueada'; end if;
  if not exists (
    select 1 from public.user_roles r
    where r.user_id=v_inviter and r.role='tecnico'::public.app_role
  ) then
    return 'codigo_indisponivel';
  end if;
  select inviter_user_id into v_prior
    from public.eut_technician_referrals
    where invited_user_id=v_user;
  if v_prior is not null then
    return case when v_prior=v_inviter
      then 'ja_registrado' else 'convite_ja_vinculado' end;
  end if;
  insert into public.eut_technician_referrals
    (invited_user_id,inviter_user_id)
    values(v_user,v_inviter)
    on conflict(invited_user_id) do nothing;
  select inviter_user_id into v_prior
    from public.eut_technician_referrals
    where invited_user_id=v_user;
  return case when v_prior=v_inviter then 'registrado'
    else 'convite_ja_vinculado' end;
end;
$function$;

revoke all on function public.eut_my_referral_dashboard() from public,anon;
revoke all on function public.eut_accept_technician_invite(text) from public,anon;
grant execute on function public.eut_my_referral_dashboard() to authenticated;
grant execute on function public.eut_accept_technician_invite(text) to authenticated;

comment on table public.eut_technician_invite_codes is
 'One random invite code per verified technician owner. It does not expose contact details.';
comment on table public.eut_technician_referrals is
 'Voluntary, single-assignment technician-to-technician referrals. No automatic bonus, certification or requirement for directory publication.';
