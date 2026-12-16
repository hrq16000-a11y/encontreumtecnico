-- Migração segura: associação da conta e de perfis da mesma autoria em uma única transação.
create or replace function public.eut_confirm_my_legacy_account()
returns jsonb language plpgsql security definer
set search_path = pg_catalog
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_source text;
  v_wp_user_id bigint;
  v_type text;
  v_name text;
  v_linked uuid;
  v_account_owner uuid;
  v_state text;
  v_profiles integer := 0;
  v_changed integer := 0;
begin
  if v_uid is null then
    raise exception 'authentication required';
  end if;
  v_email := eut_migration.confirmed_current_email();
  if v_email is null then
    raise exception 'verified email or Google identity required';
  end if;
  -- O e-mail é a única chave de correspondência; jamais nome, telefone ou metadados JWT editáveis.
  if (select count(*) from eut_migration.legacy_accounts a where lower(btrim(a.wp_email)) = v_email) > 1 then
    raise exception 'ambiguous legacy email; manual identity check required';
  end if;
  select q.source_key, q.wp_user_id, q.intended_type, a.display_name,
         q.linked_auth_user_id, a.auth_user_id, q.state
  into v_source, v_wp_user_id, v_type, v_name, v_linked, v_account_owner, v_state
  from eut_migration.account_activation_queue q
  join eut_migration.legacy_accounts a
    on a.source_key=q.source_key and a.wp_user_id=q.wp_user_id
  where lower(btrim(a.wp_email))=v_email
  for update of q,a;
  if not found then
    return jsonb_build_object('state','sem_cadastro_anterior','profiles_linked',0);
  end if;
  if v_type not in ('tecnico','cliente') then
    return jsonb_build_object('state','administrador_requer_recuperacao_propria','profiles_linked',0);
  end if;
  if v_state = 'revisao_manual' then
    return jsonb_build_object('state','revisao_de_titularidade','profiles_linked',0);
  end if;
  if (v_linked is not null and v_linked <> v_uid)
     or (v_account_owner is not null and v_account_owner <> v_uid) then
    raise exception 'legacy account linked to another identity';
  end if;
  if exists (
    select 1 from public.user_roles r
    where r.user_id=v_uid and r.role<>v_type::public.app_role
  ) then
    return jsonb_build_object('state','papel_divergente','profiles_linked',0);
  end if;
  -- Ativa o papel original sem permitir promoção a administrador.
  insert into public.user_roles(user_id,role)
  values(v_uid,v_type::public.app_role)
  on conflict (user_id,role) do nothing;
  update eut_migration.legacy_accounts a
  set auth_user_id=v_uid,claim_status='verified'
  where a.source_key=v_source and a.wp_user_id=v_wp_user_id
    and (a.auth_user_id is null or a.auth_user_id=v_uid);
  get diagnostics v_changed = row_count;
  if v_changed <> 1 then raise exception 'legacy account association conflict'; end if;
  update eut_migration.account_activation_queue q
  set state='vinculada',linked_auth_user_id=v_uid,linked_at=coalesce(q.linked_at,now())
  where q.source_key=v_source and q.wp_user_id=v_wp_user_id
    and (q.linked_auth_user_id is null or q.linked_auth_user_id=v_uid);
  get diagnostics v_changed = row_count;
  if v_changed <> 1 then raise exception 'legacy activation association conflict'; end if;

  -- Perfil profissional: só assume titularidade de fichas publicadas na origem,
  -- não demonstrativas e de autoria idêntica à conta WordPress comprovada.
  -- Associar NÃO certifica competência, nem publica telefone ou aprova atendimento.
  if v_type='tecnico' then
    if exists (
      select 1 from eut_migration.legacy_directory d
      left join public.legacy_review_profiles v
        on v.source_key=d.source_key and v.wp_post_id=d.wp_post_id
      left join public.eut_legacy_profile_management m
        on m.source_key=d.source_key and m.wp_post_id=d.wp_post_id
      join public.legacy_profile_claims c
        on c.source_key=d.source_key and c.wp_post_id=d.wp_post_id
        and c.status='vinculado' and c.claimant_id<>v_uid
      where d.source_key=v_source and d.wp_user_id=v_wp_user_id
        and d.kind='candidate' and d.source_status='publish'
        and d.source_approved=true and coalesce(v.demo_candidate,false)=false
        and coalesce(m.record_state,'pendente')<>'excluido'
    ) then
      raise exception 'legacy profile already owned by another account';
    end if;

    insert into public.legacy_profile_claims
      (source_key,wp_post_id,claimant_id,claimant_note,status,review_note)
    select d.source_key,d.wp_post_id,v_uid,
      'Associação automática após confirmação do e-mail do titular WordPress',
      'vinculado',
      'Titularidade associada por identidade confirmada; sem certificação profissional'
    from eut_migration.legacy_directory d
    join public.legacy_review_profiles v
      on v.source_key=d.source_key and v.wp_post_id=d.wp_post_id
    left join public.eut_legacy_profile_management m
      on m.source_key=d.source_key and m.wp_post_id=d.wp_post_id
    where d.source_key=v_source and d.wp_user_id=v_wp_user_id
      and d.kind='candidate' and d.source_status='publish'
      and d.source_approved=true and v.demo_candidate=false
      and coalesce(m.record_state,'pendente')<>'excluido'
    on conflict (claimant_id,source_key,wp_post_id)
      do update set status='vinculado',
        review_note='Titularidade associada por identidade confirmada; sem certificação profissional',
        updated_at=now()
      where public.legacy_profile_claims.status in ('pendente','em_analise','vinculado');
    select count(*) into v_profiles
      from public.legacy_profile_claims c
      where c.claimant_id=v_uid and c.source_key=v_source and c.status='vinculado';
  end if;
  return jsonb_build_object(
    'state','vinculada',
    'legacy_name',left(coalesce(nullif(btrim(v_name),''),'Conta anterior'),100),
    'intended_type',v_type,
    'profiles_linked',v_profiles
  );
end;
$$;
revoke all on function public.eut_confirm_my_legacy_account() from public,anon;
grant execute on function public.eut_confirm_my_legacy_account() to authenticated;

-- Só o próprio titular já associado enxerga os dados antigos para conferir/reaproveitar.
create or replace function public.eut_my_linked_legacy_candidate_details()
returns table (
  wp_post_id bigint, legacy_name text, legacy_bio text, legacy_specialty text,
  legacy_location1 text, legacy_location2 text, legacy_location3 text
) language sql stable security definer
set search_path=pg_catalog
as $$
  select d.wp_post_id,
    left(d.title,120)::text,
    left(nullif(btrim(d.plain_bio),''),1500)::text,
    left(nullif(btrim(d.specialty_title),''),180)::text,
    left(nullif(btrim(d.location1),''),160)::text,
    left(nullif(btrim(d.location2),''),160)::text,
    left(nullif(btrim(d.location3),''),160)::text
  from eut_migration.legacy_accounts a
  join eut_migration.account_activation_queue q
    on q.source_key=a.source_key and q.wp_user_id=a.wp_user_id
  join eut_migration.legacy_directory d
    on d.source_key=a.source_key and d.wp_user_id=a.wp_user_id
  join public.legacy_profile_claims c
    on c.source_key=d.source_key and c.wp_post_id=d.wp_post_id
  where a.auth_user_id=(select auth.uid())
    and q.linked_auth_user_id=(select auth.uid())
    and lower(btrim(a.wp_email))=(select eut_migration.confirmed_current_email())
    and q.intended_type='tecnico' and c.claimant_id=(select auth.uid())
    and c.status='vinculado'
    and d.kind='candidate' and d.source_status='publish'
  order by d.wp_post_id limit 25;
$$;
revoke all on function public.eut_my_linked_legacy_candidate_details() from public,anon;
grant execute on function public.eut_my_linked_legacy_candidate_details() to authenticated;
