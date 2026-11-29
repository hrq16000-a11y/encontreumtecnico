-- A1.6 PROPOSAL ONLY. Install exclusively after exact A1.2/A1.3/A1.5 in disposable staging.
-- No automatic production migration, account or role mutation, commercial consent, or contact transfer.
BEGIN;
DO $preflight$
BEGIN
  IF to_regclass('eut_moderation.admin_client_link_proofs') IS NULL
    OR to_regclass('eut_moderation.admin_client_record_links') IS NOT NULL
    OR NOT EXISTS (SELECT 1 FROM pg_proc p WHERE p.oid=to_regprocedure('public.eut_admin_users_unified_360(text,text,text,integer,text,text)') AND md5(p.prosrc)='26a2cfed75029965b10761ff8a29f8a2' AND p.proconfig=ARRAY['search_path=pg_catalog']::text[] AND NOT has_function_privilege('anon',p.oid,'EXECUTE') AND p.prosecdef AND has_function_privilege('authenticated',p.oid,'EXECUTE'))
    OR NOT EXISTS (SELECT 1 FROM pg_proc p WHERE p.oid=to_regprocedure('public.eut_admin_client_record_get(uuid)') AND md5(p.prosrc)='a62db977f6318b7b44796768efbf848b' AND p.proconfig=ARRAY['search_path=pg_catalog']::text[] AND NOT has_function_privilege('anon',p.oid,'EXECUTE') AND p.prosecdef AND has_function_privilege('authenticated',p.oid,'EXECUTE'))
    OR NOT EXISTS (SELECT 1 FROM pg_proc p WHERE p.oid=to_regprocedure('public.eut_admin_client_record_command(uuid,text,uuid,bigint,jsonb,text)') AND md5(p.prosrc)='6c3e158a513c1147c9990982d75cdbbf' AND p.proconfig=ARRAY['search_path=pg_catalog']::text[] AND NOT has_function_privilege('anon',p.oid,'EXECUTE') AND p.prosecdef AND has_function_privilege('authenticated',p.oid,'EXECUTE'))
    OR NOT EXISTS (SELECT 1 FROM pg_proc p WHERE p.oid=to_regprocedure('eut_moderation.client_record_conflict(uuid,text,text)') AND md5(p.prosrc)='2d3bbf6b9ed04e8a7155c60f6a274c00' AND p.proconfig=ARRAY['search_path=pg_catalog']::text[] AND NOT has_function_privilege('anon',p.oid,'EXECUTE') AND NOT p.prosecdef AND NOT has_function_privilege('authenticated',p.oid,'EXECUTE'))
    OR NOT EXISTS (SELECT 1 FROM pg_proc p WHERE p.oid=to_regprocedure('public.eut_admin_client_link_proof_issue(uuid,bigint,uuid,text,boolean)') AND md5(p.prosrc)='5af145c5f0c120537999c7e6f7371b3c' AND p.proconfig=ARRAY['search_path=pg_catalog']::text[] AND NOT has_function_privilege('anon',p.oid,'EXECUTE') AND p.prosecdef AND has_function_privilege('authenticated',p.oid,'EXECUTE'))
    OR NOT EXISTS (SELECT 1 FROM pg_proc p WHERE p.oid=to_regprocedure('public.eut_client_link_proof_accept(uuid,text,boolean)') AND md5(p.prosrc)='b37e6308d8419ae2b41222b0dea41861' AND p.proconfig=ARRAY['search_path=pg_catalog']::text[] AND NOT has_function_privilege('anon',p.oid,'EXECUTE') AND p.prosecdef AND has_function_privilege('authenticated',p.oid,'EXECUTE'))
    OR NOT EXISTS (SELECT 1 FROM pg_proc p WHERE p.oid=to_regprocedure('public.eut_admin_client_link_proof_get(uuid)') AND md5(p.prosrc)='ca4daf06a341e911a58c2c1d7c1c3b66' AND p.proconfig=ARRAY['search_path=pg_catalog']::text[] AND NOT has_function_privilege('anon',p.oid,'EXECUTE') AND p.prosecdef AND has_function_privilege('authenticated',p.oid,'EXECUTE'))
  THEN RAISE EXCEPTION 'Contratos A1.2/A1.3/A1.5 divergentes; não instale A1.6'; END IF;
END $preflight$;

ALTER TABLE eut_moderation.admin_client_link_proofs DROP CONSTRAINT admin_client_link_proofs_state_check;
ALTER TABLE eut_moderation.admin_client_link_proofs ADD CONSTRAINT admin_client_link_proofs_state_check
  CHECK(state IN ('pending','accepted','revoked','expired','consumed'));
-- A1.5 proofs without a recorded acceptance session must be reissued.
ALTER TABLE eut_moderation.admin_client_link_proofs ADD COLUMN accepted_session_id uuid;
ALTER TABLE eut_moderation.admin_client_link_proofs ADD CONSTRAINT admin_client_link_consumed_check
  CHECK(state<>'consumed' OR (accepted_session_id IS NOT NULL AND accepted_at IS NOT NULL));

-- Independent association: retain both original records, never copy credentials,
-- contacts, preferences or historical identities. No FK to auth.users to avoid
-- blocking account deletion; the historical association is reserved.
CREATE TABLE eut_moderation.admin_client_record_links (
  record_id uuid PRIMARY KEY REFERENCES eut_moderation.admin_client_records(id) ON DELETE RESTRICT,
  auth_user_id uuid UNIQUE NOT NULL,
  proof_id uuid UNIQUE NOT NULL REFERENCES eut_moderation.admin_client_link_proofs(id) ON DELETE RESTRICT,
  request_id uuid UNIQUE NOT NULL CHECK(request_id<>'00000000-0000-0000-0000-000000000000'::uuid),
  linked_by uuid NOT NULL,
  prior_revision bigint NOT NULL CHECK(prior_revision BETWEEN 1 AND 9007199254740990),
  linked_revision bigint NOT NULL CHECK(linked_revision=prior_revision+1),
  linked_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE eut_moderation.admin_client_record_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON eut_moderation.admin_client_record_links FROM PUBLIC,anon,authenticated;

-- Conservative operational eligibility; not a mutation of the account or roles.
CREATE FUNCTION eut_moderation.client_record_account_restricted(_record_id uuid) RETURNS boolean
LANGUAGE sql STABLE SET search_path='pg_catalog' AS $f$
  SELECT EXISTS(SELECT 1 FROM eut_moderation.admin_client_record_links l
    WHERE l.record_id=_record_id AND NOT eut_moderation.client_link_candidate_eligible(l.auth_user_id));
$f$;
REVOKE ALL ON FUNCTION eut_moderation.client_record_account_restricted(uuid) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION eut_moderation.client_record_link_conflict(_id uuid,_target uuid,_email text,_phone text) RETURNS boolean
LANGUAGE sql STABLE SET search_path='pg_catalog' AS $f$
  SELECT
    (_email IS NOT NULL AND (
      EXISTS (SELECT 1 FROM eut_moderation.admin_client_records r WHERE r.id<>_id AND r.email=_email)
      OR EXISTS (SELECT 1 FROM auth.users u WHERE u.id IS DISTINCT FROM _target AND lower(btrim(u.email))=_email)
      OR EXISTS (SELECT 1 FROM eut_moderation.admin_technician_identity i WHERE lower(btrim(i.contact_email))=_email)
      OR EXISTS (SELECT 1 FROM eut_migration.legacy_accounts a WHERE lower(btrim(a.wp_email))=_email)
      OR EXISTS (SELECT 1 FROM eut_migration.legacy_directory d WHERE lower(btrim(d.contact_email))=_email)
    ))
    OR (_phone IS NOT NULL AND (
      EXISTS (SELECT 1 FROM eut_moderation.admin_client_records r WHERE r.id<>_id AND r.phone_e164=_phone)
      OR EXISTS (SELECT 1 FROM eut_moderation.imported_user_registry i WHERE i.phone_e164=_phone)
      OR EXISTS (SELECT 1 FROM public.eut_technician_private_contacts c WHERE c.phone_e164=_phone)
      OR EXISTS (SELECT 1 FROM eut_moderation.admin_technician_record_contacts c WHERE c.phone_e164=_phone)
      OR EXISTS (SELECT 1 FROM auth.users u WHERE u.id IS DISTINCT FROM _target AND eut_moderation.client_record_phone_digits(u.phone)=substring(_phone FROM 2))
      OR EXISTS (SELECT 1 FROM eut_migration.legacy_directory d
        WHERE eut_moderation.client_record_phone_digits(d.contact_phone)=substring(_phone FROM 2))
    ));
$f$;
REVOKE ALL ON FUNCTION eut_moderation.client_record_link_conflict(uuid,uuid,text,text) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION eut_moderation.client_record_conflict(_id uuid,_email text,_phone text) RETURNS boolean
LANGUAGE sql STABLE SET search_path='pg_catalog' AS $f$
  SELECT eut_moderation.client_record_link_conflict(_id,
    (SELECT l.auth_user_id FROM eut_moderation.admin_client_record_links l WHERE l.record_id=_id),_email,_phone);
$f$;

CREATE FUNCTION eut_moderation.client_record_link_projection(_record_id uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SET search_path='pg_catalog' AS $f$
DECLARE v_result jsonb;
BEGIN
  SELECT jsonb_build_object(
    'record_key','client-record:'||r.id::text,'record_id',r.id,'revision',r.revision,
    'role','cliente','origin','manual','name',r.display_name,
    'city_ibge_id',r.city_ibge_id,'city',m.name,'uf',m.uf,
    'email',r.email,'phone',r.phone_e164,
    'admin_active',r.admin_active,'archived',r.archived_at IS NOT NULL,
    'contact_restricted',eut_moderation.client_record_phone_blocked(r.phone_e164),
    'auth_user_id',cl.auth_user_id,'created_at',r.created_at,'updated_at',r.updated_at,
    'account_exists',u.id IS NOT NULL,'account_restricted',eut_moderation.client_record_account_restricted(r.id)
  ) INTO v_result
  FROM eut_moderation.admin_client_records r
  LEFT JOIN public.eut_ibge_municipalities m ON m.id=r.city_ibge_id
  LEFT JOIN eut_moderation.admin_client_record_links cl ON cl.record_id=r.id
  LEFT JOIN auth.users u ON u.id=cl.auth_user_id
  WHERE r.id=_record_id;
  IF v_result IS NULL THEN RAISE EXCEPTION 'Ficha de cliente não localizada' USING ERRCODE='P0002'; END IF;
  RETURN v_result;
END $f$;
REVOKE ALL ON FUNCTION eut_moderation.client_record_link_projection(uuid) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.eut_admin_client_record_get(_record_id uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='pg_catalog' AS $f$
BEGIN
  PERFORM eut_moderation.assert_client_record_admin();
  RETURN eut_moderation.client_record_link_projection(_record_id);
END $f$;

CREATE OR REPLACE FUNCTION public.eut_admin_client_record_command(
  _request_id uuid,_action text,_record_id uuid,_expected_revision bigint,
  _fields jsonb,_reason text
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='pg_catalog' AS $f$
DECLARE
  v_actor uuid:=eut_moderation.assert_client_record_admin();
  v_reason text:=btrim(coalesce(_reason,''));
  v_fingerprint bytea;
  v_prior eut_moderation.admin_client_record_commands%ROWTYPE;
  v_old eut_moderation.admin_client_records%ROWTYPE;
  v_new eut_moderation.admin_client_records%ROWTYPE;
  v_id uuid;
  v_name text;
  v_city integer;
  v_email text;
  v_phone text;
  v_phone_kind text;
  v_email_kind text;
  v_field text;
  v_kind text;
  v_restricted boolean:=false;
  v_result jsonb;
  v_before jsonb:='{}'::jsonb;
  v_after jsonb;
BEGIN
  IF _request_id IS NULL OR _request_id='00000000-0000-0000-0000-000000000000'::uuid
    OR _action IS NULL OR _action NOT IN ('create','update','suspend','reactivate','archive','restore')
    OR char_length(v_reason) NOT BETWEEN 8 AND 400
    OR v_reason ~* '(@|https?://|www[.]|wa[.]me|[+]?[0-9][0-9 ().-]{8,}[0-9]|[[:cntrl:]])'
  THEN RAISE EXCEPTION 'Comando ou justificativa inválidos' USING ERRCODE='22023'; END IF;

  IF _action='create' THEN
    IF _record_id IS NOT NULL OR _expected_revision IS NOT NULL THEN
      RAISE EXCEPTION 'Cadastro novo não sobrescreve ficha' USING ERRCODE='22023';
    END IF;
  ELSIF _record_id IS NULL OR _record_id='00000000-0000-0000-0000-000000000000'::uuid
    OR _expected_revision IS NULL OR _expected_revision NOT BETWEEN 1 AND 9007199254740991 THEN
    RAISE EXCEPTION 'Identidade ou revisão inválida' USING ERRCODE='22023';
  END IF;
  IF _action IN ('create','update') THEN
    IF _fields IS NULL OR jsonb_typeof(_fields)<>'object' THEN
      RAISE EXCEPTION 'Campos da ficha inválidos' USING ERRCODE='22023';
    END IF;
    IF NOT (_fields ?& ARRAY['name','cityId','email','phone'])
      OR EXISTS (SELECT 1 FROM jsonb_object_keys(_fields) AS x(key)
        WHERE x.key NOT IN ('name','cityId','email','phone'))
      OR jsonb_typeof(_fields->'name')<>'string'
      OR jsonb_typeof(_fields->'cityId') NOT IN ('number','null')
    THEN RAISE EXCEPTION 'Campos da ficha inválidos' USING ERRCODE='22023'; END IF;
    FOREACH v_field IN ARRAY ARRAY['email','phone'] LOOP
      IF jsonb_typeof(_fields->v_field)<>'object' THEN
        RAISE EXCEPTION 'Ação de contato inválida' USING ERRCODE='22023';
      END IF;
      v_kind:=_fields->v_field->>'kind';
      IF v_kind IS NULL OR v_kind NOT IN ('keep','remove','replace')
        OR EXISTS (SELECT 1 FROM jsonb_object_keys(_fields->v_field) AS x(key)
          WHERE x.key NOT IN ('kind','value'))
        OR (v_kind='replace' AND jsonb_typeof(_fields->v_field->'value') IS DISTINCT FROM 'string')
        OR (v_kind<>'replace' AND (_fields->v_field) ? 'value')
        OR (_action='create' AND v_kind='remove')
      THEN RAISE EXCEPTION 'Ação de contato inválida' USING ERRCODE='22023'; END IF;
    END LOOP;
  ELSIF _fields IS NOT NULL AND _fields<>'null'::jsonb THEN
    RAISE EXCEPTION 'Transição não aceita campos cadastrais' USING ERRCODE='22023';
  END IF;

  -- Serialize retries of the same command. The digest includes actor, all
  -- inputs and expected revision; only a matching replay returns prior outcome.
  v_fingerprint:=sha256(convert_to(jsonb_build_object(
    'actor',v_actor,'action',_action,'record_id',_record_id,'revision',_expected_revision,
    'fields',_fields,'reason',v_reason)::text,'UTF8'));
  PERFORM pg_advisory_xact_lock(hashtextextended(_request_id::text,11992026));
  SELECT * INTO v_prior FROM eut_moderation.admin_client_record_commands WHERE request_id=_request_id;
  IF FOUND THEN
    IF v_prior.actor_id<>v_actor OR v_prior.fingerprint<>v_fingerprint THEN
      RAISE EXCEPTION 'Chave de comando já utilizada com outros dados' USING ERRCODE='23505';
    END IF;
    RETURN v_prior.result || jsonb_build_object('idempotent',true);
  END IF;

  IF _action='create' THEN
    v_id:=gen_random_uuid();
    v_new.id:=v_id;
    v_new.revision:=1;
    v_new.admin_active:=true;
  ELSE
    SELECT * INTO v_old FROM eut_moderation.admin_client_records WHERE id=_record_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Ficha de cliente não localizada' USING ERRCODE='P0002'; END IF;
    IF v_old.revision<>_expected_revision OR v_old.revision>=9007199254740991 THEN
      RAISE EXCEPTION 'Revisão desatualizada; recarregue a ficha' USING ERRCODE='PT409';
    END IF;
    IF v_old.archived_at IS NOT NULL AND _action<>'restore' THEN
      RAISE EXCEPTION 'Restaure a ficha antes de modificá-la' USING ERRCODE='22023';
    END IF;
    v_id:=v_old.id;
    v_new:=v_old;
    v_new.revision:=v_old.revision+1;
    v_restricted:=eut_moderation.client_record_phone_blocked(v_old.phone_e164);
    v_before:=jsonb_build_object('revision',v_old.revision,'active',v_old.admin_active,
      'archived',v_old.archived_at IS NOT NULL,'contact_restricted',v_restricted,
      'has_email',v_old.email IS NOT NULL,'has_phone',v_old.phone_e164 IS NOT NULL);
  END IF;

  IF _action IN ('create','update') THEN
    v_name:=btrim(_fields->>'name');
    IF char_length(v_name) NOT BETWEEN 3 AND 120 OR
      v_name ~* '(@|https?://|www[.]|wa[.]me|[+]?[0-9][0-9 ().-]{8,}[0-9]|[[:cntrl:]])'
    THEN RAISE EXCEPTION 'Nome cadastral inválido' USING ERRCODE='22023'; END IF;
    IF jsonb_typeof(_fields->'cityId')='number' THEN
      IF (_fields->>'cityId') !~ '^[1-9][0-9]{0,8}$' THEN
        RAISE EXCEPTION 'Código IBGE inválido' USING ERRCODE='22023';
      END IF;
      v_city:=(_fields->>'cityId')::integer;
      IF NOT EXISTS (SELECT 1 FROM public.eut_ibge_municipalities m WHERE m.id=v_city) THEN
        RAISE EXCEPTION 'Município não consta no catálogo IBGE' USING ERRCODE='22023';
      END IF;
    END IF;

    v_phone_kind:=_fields->'phone'->>'kind';
    v_email_kind:=_fields->'email'->>'kind';
    IF v_restricted AND (v_phone_kind<>'keep' OR v_email_kind<>'keep') THEN
      RAISE EXCEPTION 'Contato restrito não pode ser alterado por este fluxo' USING ERRCODE='42501';
    END IF;
    v_email:=CASE v_email_kind WHEN 'keep' THEN v_old.email
      WHEN 'replace' THEN lower(btrim(_fields->'email'->>'value')) ELSE NULL END;
    v_phone:=CASE v_phone_kind WHEN 'keep' THEN v_old.phone_e164
      WHEN 'replace' THEN '+'||eut_moderation.client_record_phone_digits(_fields->'phone'->>'value') ELSE NULL END;
    IF v_email_kind='replace' AND (v_email IS NULL OR length(v_email)>254
       OR v_email !~ '^[^[:space:]@]+@[^[:space:]@.]+([.][^[:space:]@.]+)+$'
       OR v_email ~ '[[:cntrl:]]') THEN
      RAISE EXCEPTION 'E-mail inválido' USING ERRCODE='22023';
    END IF;
    IF v_phone_kind='replace' AND (v_phone IS NULL OR eut_moderation.client_record_phone_blocked(v_phone)) THEN
      RAISE EXCEPTION 'Telefone inválido ou restrito' USING ERRCODE='22023';
    END IF;
    -- Lock the new manual contact(s) in deterministic order; unique indexes
    -- protect concurrent commands in this table. Do not echo conflicting PII.
    IF v_email_kind='replace' THEN
      PERFORM pg_advisory_xact_lock(hashtextextended('email:'||v_email,11992027));
    END IF;
    IF v_phone_kind='replace' THEN
      PERFORM pg_advisory_xact_lock(hashtextextended('phone:'||v_phone,11992027));
    END IF;
    IF eut_moderation.client_record_conflict(v_id,
      CASE WHEN v_email_kind='replace' THEN v_email ELSE NULL END,
      CASE WHEN v_phone_kind='replace' THEN v_phone ELSE NULL END) THEN
      RAISE EXCEPTION 'Contato já existente; reconciliação manual necessária' USING ERRCODE='23505';
    END IF;
    v_new.display_name:=v_name; v_new.city_ibge_id:=v_city;
    v_new.email:=v_email; v_new.phone_e164:=v_phone;
  ELSIF _action='suspend' THEN
    IF NOT v_old.admin_active THEN RAISE EXCEPTION 'Ficha já suspensa' USING ERRCODE='22023'; END IF;
    v_new.admin_active:=false;
  ELSIF _action='reactivate' THEN
    IF v_old.admin_active OR v_restricted OR eut_moderation.client_record_account_restricted(v_id) OR
      eut_moderation.client_record_conflict(v_id,v_old.email,v_old.phone_e164) THEN
      RAISE EXCEPTION 'Ficha habilitada, restrita ou com conflito' USING ERRCODE='22023';
    END IF;
    v_new.admin_active:=true;
  ELSIF _action='archive' THEN
    v_new.active_before_archive:=v_old.admin_active;
    v_new.archived_at:=clock_timestamp(); v_new.admin_active:=false;
  ELSIF _action='restore' THEN
    IF v_old.archived_at IS NULL THEN RAISE EXCEPTION 'Ficha não arquivada' USING ERRCODE='22023'; END IF;
    v_new.admin_active:=v_old.active_before_archive AND NOT v_restricted AND
      NOT eut_moderation.client_record_account_restricted(v_id) AND
      NOT eut_moderation.client_record_conflict(v_id,v_old.email,v_old.phone_e164);
    v_new.archived_at:=NULL; v_new.active_before_archive:=NULL;
  END IF;

  BEGIN
    IF _action='create' THEN
      INSERT INTO eut_moderation.admin_client_records(id,display_name,city_ibge_id,email,phone_e164)
        VALUES(v_id,v_new.display_name,v_new.city_ibge_id,v_new.email,v_new.phone_e164)
        RETURNING * INTO v_new;
    ELSE
      UPDATE eut_moderation.admin_client_records SET revision=v_new.revision,
        display_name=v_new.display_name,city_ibge_id=v_new.city_ibge_id,email=v_new.email,
        phone_e164=v_new.phone_e164,admin_active=v_new.admin_active,
        archived_at=v_new.archived_at,active_before_archive=v_new.active_before_archive,updated_at=clock_timestamp()
        WHERE id=v_id RETURNING * INTO v_new;
    END IF;
  EXCEPTION WHEN unique_violation THEN
    -- A competing manual write can win between validation and the index.
    -- Never propagate PostgreSQL's default detail containing private contact.
    RAISE EXCEPTION 'Contato já existente; reconciliação manual necessária' USING ERRCODE='23505';
  END;

  v_after:=jsonb_build_object('revision',v_new.revision,'active',v_new.admin_active,
    'archived',v_new.archived_at IS NOT NULL,
    'contact_restricted',eut_moderation.client_record_phone_blocked(v_new.phone_e164),
    'has_email',v_new.email IS NOT NULL,'has_phone',v_new.phone_e164 IS NOT NULL,
    'name_changed',v_new.display_name IS DISTINCT FROM v_old.display_name,
    'city_changed',v_new.city_ibge_id IS DISTINCT FROM v_old.city_ibge_id,
    'email_changed',v_new.email IS DISTINCT FROM v_old.email,
    'phone_changed',v_new.phone_e164 IS DISTINCT FROM v_old.phone_e164);
  -- Audit records contain metadata and flags, not the raw private fields.
  INSERT INTO public.eut_admin_management_log(actor_id,target_type,target_key,action,reason,before_state,after_state)
    VALUES(v_actor,'client_record','client-record:'||v_id::text,_action,v_reason,v_before,v_after);

  v_result:=jsonb_build_object('record_id',v_id,'record_key','client-record:'||v_id::text,
    'revision',v_new.revision,'admin_active',v_new.admin_active,'archived',v_new.archived_at IS NOT NULL,
    'created',_action='create','idempotent',false);
  INSERT INTO eut_moderation.admin_client_record_commands(request_id,actor_id,fingerprint,record_id,committed_revision,result)
    VALUES(_request_id,v_actor,v_fingerprint,v_id,v_new.revision,v_result);
  RETURN v_result;
END $f$;

CREATE OR REPLACE FUNCTION public.eut_admin_client_link_proof_issue(
  _record_id uuid,_expected_revision bigint,_account_id uuid,_method text,_attested boolean
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='pg_catalog' AS $f$
DECLARE a uuid:=eut_moderation.assert_client_link_admin();
  r eut_moderation.admin_client_records%ROWTYPE;
  p eut_moderation.admin_client_link_proofs%ROWTYPE;
  t timestamptz:=clock_timestamp();
  secret text;
BEGIN
  IF _record_id IS NULL OR _expected_revision IS NULL OR _expected_revision<1
    OR _account_id IS NULL OR _account_id=a OR _attested IS DISTINCT FROM true
    OR _method IS NULL OR _method NOT IN ('verified_existing_channel','verified_in_person')
  THEN RAISE EXCEPTION 'Prova inválida' USING ERRCODE='22023'; END IF;
  -- Rare proof operations are serialized deliberately. Consistent locking:
  -- proof mutex -> record -> auth user -> proof row. No link/role changes.
  PERFORM pg_advisory_xact_lock(61866201747156::bigint);
  SELECT * INTO r FROM eut_moderation.admin_client_records cr WHERE cr.id=_record_id FOR UPDATE;
  IF NOT FOUND OR r.revision<>_expected_revision
    THEN RAISE EXCEPTION 'Ficha/revisão divergente' USING ERRCODE='PT409'; END IF;
  PERFORM 1 FROM auth.users u WHERE u.id=_account_id FOR UPDATE;
  IF EXISTS (SELECT 1 FROM eut_moderation.admin_client_record_links l WHERE l.record_id=_record_id OR l.auth_user_id=_account_id)
    OR NOT r.admin_active OR r.archived_at IS NOT NULL
    OR eut_moderation.client_record_phone_blocked(r.phone_e164)
    OR NOT eut_moderation.client_link_candidate_eligible(_account_id)
  THEN RAISE EXCEPTION 'Ficha ou conta inelegível' USING ERRCODE='42501'; END IF;

  t:=clock_timestamp();
  UPDATE eut_moderation.admin_client_link_proofs x SET state='expired',token_digest=NULL
    WHERE x.state IN ('pending','accepted') AND x.expires_at<=t
      AND (x.record_id=_record_id OR x.target_auth_id=_account_id);
  IF EXISTS(SELECT 1 FROM eut_moderation.admin_client_link_proofs x
    WHERE x.state IN ('pending','accepted') AND (x.record_id=_record_id OR x.target_auth_id=_account_id))
  THEN RAISE EXCEPTION 'Já existe prova ativa; revise/revogue antes de emitir outra' USING ERRCODE='23505'; END IF;
  secret:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
  INSERT INTO eut_moderation.admin_client_link_proofs(record_id,record_revision,target_auth_id,issued_by,method,token_digest,issued_at,expires_at)
    VALUES(r.id,r.revision,_account_id,a,_method,sha256(convert_to(secret,'UTF8')),t,t+interval '20 minutes')
    RETURNING * INTO p;
  INSERT INTO public.eut_admin_management_log(actor_id,target_type,target_key,action,reason,before_state,after_state)
    VALUES(a,'client_record','client-record:'||r.id::text,'link_proof_issued','Verificação independente atestada',
      '{}'::jsonb,jsonb_build_object('proof_id',p.id,'state','pending','revision',r.revision,'method',p.method));
  RETURN jsonb_build_object('proof_id',p.id,'secret',secret,'expires_at',p.expires_at,'state','pending','linked',false);
END $f$;

CREATE OR REPLACE FUNCTION public.eut_client_link_proof_accept(_proof_id uuid,_secret text,_confirm boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='pg_catalog' AS $f$
DECLARE a uuid:=auth.uid();
  p eut_moderation.admin_client_link_proofs%ROWTYPE;
  r eut_moderation.admin_client_records%ROWTYPE;
  t timestamptz;
BEGIN
  IF _proof_id IS NULL OR _confirm IS DISTINCT FROM true OR _secret IS NULL
    OR _secret !~ '^[0-9a-f]{64}$'
    OR NOT eut_moderation.client_link_candidate_eligible(a)
    OR NOT eut_moderation.client_link_session_live(a)
    OR NOT public.eut_account_operational()
  THEN RAISE EXCEPTION 'Prova indisponível ou inválida' USING ERRCODE='42501'; END IF;
  PERFORM pg_advisory_xact_lock(61866201747156::bigint);
  SELECT * INTO p FROM eut_moderation.admin_client_link_proofs x
    WHERE x.id=_proof_id AND x.target_auth_id=a AND x.state='pending';
  IF NOT FOUND OR p.expires_at<=clock_timestamp()
     OR p.token_digest IS DISTINCT FROM sha256(convert_to(_secret,'UTF8'))
  THEN RAISE EXCEPTION 'Prova indisponível ou inválida' USING ERRCODE='42501'; END IF;
  SELECT * INTO r FROM eut_moderation.admin_client_records cr WHERE cr.id=p.record_id FOR UPDATE;
  PERFORM 1 FROM auth.users u WHERE u.id=a FOR UPDATE;
  t:=clock_timestamp();
  IF r.id IS NULL OR r.revision<>p.record_revision OR NOT r.admin_active OR r.archived_at IS NOT NULL
    OR p.expires_at<=t OR eut_moderation.client_record_phone_blocked(r.phone_e164)
    OR NOT eut_moderation.client_link_candidate_eligible(a)
    OR NOT eut_moderation.client_link_session_live(a) OR NOT public.eut_account_operational()
  THEN RAISE EXCEPTION 'Prova indisponível ou inválida' USING ERRCODE='42501'; END IF;
  UPDATE eut_moderation.admin_client_link_proofs SET state='accepted',accepted_at=t,token_digest=NULL,accepted_session_id=(auth.jwt()->>'session_id')::uuid
    WHERE id=p.id AND state='pending';
  IF NOT FOUND THEN RAISE EXCEPTION 'Prova indisponível ou inválida' USING ERRCODE='42501'; END IF;
  INSERT INTO public.eut_admin_management_log(actor_id,target_type,target_key,action,reason,before_state,after_state)
    VALUES(a,'client_record','client-record:'||r.id::text,'link_proof_accepted','Confirmação explícita pelo titular autenticado',
      jsonb_build_object('proof_id',p.id,'state','pending'),jsonb_build_object('proof_id',p.id,'state','accepted','revision',r.revision));
  RETURN jsonb_build_object('accepted',true,'linked',false);
END $f$;

CREATE OR REPLACE FUNCTION public.eut_admin_client_link_proof_get(_proof_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='pg_catalog' AS $f$
DECLARE result jsonb;
BEGIN
  PERFORM eut_moderation.assert_client_link_admin();
  SELECT jsonb_build_object('proof_id',p.id,'record_id',p.record_id,'account_id',p.target_auth_id,
    'record_revision',p.record_revision,'method',p.method,'state',
    CASE WHEN p.state IN ('pending','accepted') AND p.expires_at<=now() THEN 'expired' ELSE p.state END,
    'expires_at',p.expires_at,'accepted_at',p.accepted_at,
    'ready_for_review',p.state='accepted' AND p.expires_at>now()
      AND r.revision=p.record_revision AND r.admin_active AND r.archived_at IS NULL
      AND NOT eut_moderation.client_record_phone_blocked(r.phone_e164)
      AND eut_moderation.client_link_candidate_eligible(p.target_auth_id)
      AND EXISTS(SELECT 1 FROM auth.sessions s WHERE s.id=p.accepted_session_id AND s.user_id=p.target_auth_id
        AND (s.not_after IS NULL OR s.not_after>now())),
    'linked',p.state='consumed' AND EXISTS(SELECT 1 FROM eut_moderation.admin_client_record_links l WHERE l.proof_id=p.id)) INTO result
  FROM eut_moderation.admin_client_link_proofs p
  JOIN eut_moderation.admin_client_records r ON r.id=p.record_id WHERE p.id=_proof_id;
  IF result IS NULL THEN RAISE EXCEPTION 'Prova não localizada' USING ERRCODE='P0002'; END IF;
  RETURN result;
END $f$;

-- Exact pair recovery after a lost issue response, never returns/recreates secret.
-- An empty result (P0002) is not evidence that an in-flight write cannot finish.
CREATE FUNCTION public.eut_admin_client_link_proof_find(_record_id uuid,_account_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='pg_catalog' AS $f$
DECLARE pid uuid;
BEGIN
  PERFORM eut_moderation.assert_client_link_admin();
  IF _record_id IS NULL OR _account_id IS NULL THEN RAISE EXCEPTION 'Identidade inválida' USING ERRCODE='22023'; END IF;
  SELECT p.id INTO pid FROM eut_moderation.admin_client_link_proofs p
    WHERE p.record_id=_record_id AND p.target_auth_id=_account_id
    ORDER BY p.issued_at DESC,p.id DESC LIMIT 1;
  IF pid IS NULL THEN RAISE EXCEPTION 'Prova não localizada' USING ERRCODE='P0002'; END IF;
  RETURN public.eut_admin_client_link_proof_get(pid);
END $f$;
REVOKE ALL ON FUNCTION public.eut_admin_client_link_proof_find(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.eut_admin_client_link_proof_find(uuid,uuid) TO authenticated;

-- Complete only with the accepted exact two-sided proof, live claimant session,
-- fresh revision, explicit admin confirmation and conflict-free identity.
-- Replay an identical successful command, never repeat/link a different pair.
CREATE FUNCTION public.eut_admin_client_link_finalize(
  _request_id uuid,_proof_id uuid,_record_id uuid,_expected_revision bigint,_account_id uuid,_confirm boolean
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='pg_catalog' AS $f$
DECLARE a uuid:=eut_moderation.assert_client_link_admin();
  r eut_moderation.admin_client_records%ROWTYPE;
  p eut_moderation.admin_client_link_proofs%ROWTYPE;
  l eut_moderation.admin_client_record_links%ROWTYPE;
  t timestamptz;
BEGIN
  IF _request_id IS NULL OR _request_id='00000000-0000-0000-0000-000000000000'::uuid
    OR _proof_id IS NULL OR _record_id IS NULL OR _account_id IS NULL OR _account_id=a
    OR _expected_revision IS NULL OR _expected_revision NOT BETWEEN 1 AND 9007199254740990
    OR _confirm IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Vínculo inválido; confirme as identidades' USING ERRCODE='22023'; END IF;
  PERFORM pg_advisory_xact_lock(61866201747156::bigint);
  SELECT * INTO l FROM eut_moderation.admin_client_record_links x WHERE x.request_id=_request_id;
  IF FOUND THEN
    IF l.linked_by<>a OR l.proof_id<>_proof_id OR l.record_id<>_record_id
      OR l.auth_user_id<>_account_id OR l.prior_revision<>_expected_revision
    THEN RAISE EXCEPTION 'Chave de comando utilizada com outros dados' USING ERRCODE='23505'; END IF;
    RETURN jsonb_build_object('record_id',l.record_id,'record_key','client-record:'||l.record_id::text,
      'account_id',l.auth_user_id,'proof_id',l.proof_id,'revision',l.linked_revision,'linked',true,'idempotent',true);
  END IF;
  SELECT * INTO r FROM eut_moderation.admin_client_records WHERE id=_record_id FOR UPDATE;
  IF NOT FOUND OR r.revision<>_expected_revision
  THEN RAISE EXCEPTION 'Ficha/revisão divergente' USING ERRCODE='PT409'; END IF;
  PERFORM 1 FROM auth.users u WHERE u.id=_account_id FOR UPDATE;
  SELECT * INTO p FROM eut_moderation.admin_client_link_proofs x WHERE x.id=_proof_id FOR UPDATE;
  t:=clock_timestamp();
  IF NOT FOUND OR p.record_id<>r.id OR p.record_revision<>r.revision OR p.target_auth_id<>_account_id
    OR p.state<>'accepted' OR p.accepted_at IS NULL OR p.accepted_session_id IS NULL
    OR p.expires_at<=t OR p.token_digest IS NOT NULL
    OR NOT r.admin_active OR r.archived_at IS NOT NULL OR eut_moderation.client_record_phone_blocked(r.phone_e164)
    OR NOT eut_moderation.client_link_candidate_eligible(_account_id)
  THEN RAISE EXCEPTION 'Prova, ficha ou conta inelegível' USING ERRCODE='42501'; END IF;
  PERFORM 1 FROM auth.sessions s WHERE s.id=p.accepted_session_id AND s.user_id=_account_id
    AND (s.not_after IS NULL OR s.not_after>clock_timestamp()) FOR SHARE;
  IF NOT FOUND OR p.expires_at<=clock_timestamp()
    THEN RAISE EXCEPTION 'Sessão/prova não vigente' USING ERRCODE='42501'; END IF;
  -- A1.6 supports simple client accounts only. Imported/legacy/technical
  -- associations require their own explicit reconciliation and review.
  IF EXISTS(SELECT 1 FROM eut_moderation.admin_client_record_links x WHERE x.record_id=r.id OR x.auth_user_id=_account_id)
    OR EXISTS(SELECT 1 FROM public.technicians x WHERE x.user_id=_account_id)
    OR EXISTS(SELECT 1 FROM eut_moderation.imported_user_registry x WHERE x.linked_auth_user_id=_account_id)
    OR EXISTS(SELECT 1 FROM eut_migration.legacy_accounts x WHERE x.auth_user_id=_account_id)
    OR eut_moderation.client_record_link_conflict(r.id,_account_id,r.email,r.phone_e164)
  THEN RAISE EXCEPTION 'Identidade ou contato em conflito; revisão necessária' USING ERRCODE='23505'; END IF;

  INSERT INTO eut_moderation.admin_client_record_links(record_id,auth_user_id,proof_id,request_id,linked_by,prior_revision,linked_revision)
    VALUES(r.id,_account_id,p.id,_request_id,a,r.revision,r.revision+1) RETURNING * INTO l;
  UPDATE eut_moderation.admin_client_records SET revision=l.linked_revision,updated_at=clock_timestamp() WHERE id=r.id;
  UPDATE eut_moderation.admin_client_link_proofs SET state='consumed' WHERE id=p.id AND state='accepted';
  IF NOT FOUND THEN RAISE EXCEPTION 'Prova alterada; revisão necessária' USING ERRCODE='PT409'; END IF;
  INSERT INTO public.eut_admin_management_log(actor_id,target_type,target_key,action,reason,before_state,after_state)
    VALUES(a,'client_record','client-record:'||r.id::text,'link_finalized','Vínculo explícito após prova bilateral',
      jsonb_build_object('revision',r.revision,'linked',false),
      jsonb_build_object('revision',l.linked_revision,'linked',true,'proof_id',p.id,'account_id',_account_id,'request_id',_request_id));
  RETURN jsonb_build_object('record_id',l.record_id,'record_key','client-record:'||l.record_id::text,
    'account_id',l.auth_user_id,'proof_id',l.proof_id,'revision',l.linked_revision,'linked',true,'idempotent',false);
END $f$;
REVOKE ALL ON FUNCTION public.eut_admin_client_link_finalize(uuid,uuid,uuid,bigint,uuid,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.eut_admin_client_link_finalize(uuid,uuid,uuid,bigint,uuid,boolean) TO authenticated;

-- Preserve unrelated account rows and all prior sources/ACL/owner. One nested
-- linked_client on the existing account row. Account state and ficha state are
-- independent; filtering status on an account row keeps its account semantics.
CREATE OR REPLACE FUNCTION public.eut_admin_users_unified_360(
  _search text DEFAULT '',
  _state text DEFAULT 'todos',
  _role text DEFAULT 'todos',
  _limit integer DEFAULT 50,
  _after_name text DEFAULT NULL,
  _after_key text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog'
AS $rpc$
DECLARE
  v_actor uuid := auth.uid();
  v_search text := pg_catalog.lower(pg_catalog.btrim(coalesce(_search, '')));
  v_digits text := pg_catalog.regexp_replace(coalesce(_search, ''), '[^0-9]', '', 'g');
  v_state text := pg_catalog.lower(pg_catalog.btrim(coalesce(_state, '')));
  v_role text := pg_catalog.lower(pg_catalog.btrim(coalesce(_role, '')));
  v_total bigint := 0;
  v_items jsonb := '[]'::jsonb;
  v_more boolean := false;
  v_next_name text;
  v_next_key text;
BEGIN
  -- Keep the existing guard and additionally require the operational A1 admin.
  PERFORM eut_moderation.assert_client_record_admin();
  IF v_actor IS NULL
    OR NOT public.has_role(v_actor, 'admin'::public.app_role)
    OR NOT EXISTS (
      SELECT 1 FROM auth.users u
      WHERE u.id = v_actor AND u.email_confirmed_at IS NOT NULL
    )
    OR EXISTS (
      SELECT 1 FROM eut_moderation.blocked_accounts ba
      WHERE ba.user_id = v_actor
    )
  THEN
    RAISE EXCEPTION 'Acesso administrativo necessário' USING ERRCODE='42501';
  END IF;

  IF _limit IS NULL OR _limit NOT BETWEEN 1 AND 100
    OR pg_catalog.char_length(v_search) > 80
    OR v_state NOT IN ('todos', 'ativo', 'suspenso')
    OR pg_catalog.char_length(v_role) NOT BETWEEN 1 AND 64
    OR (_after_name IS NULL) IS DISTINCT FROM (_after_key IS NULL)
    OR pg_catalog.char_length(coalesce(_after_name, '')) > 160
    OR pg_catalog.char_length(coalesce(_after_key, '')) > 160
    OR (_after_key IS NOT NULL AND pg_catalog.btrim(_after_key) = '')
  THEN
    RAISE EXCEPTION 'Filtros ou cursor inválidos' USING ERRCODE='22023';
  END IF;

  WITH
  -- One account row per auth.users.id. A linked registry record is represented
  -- here, not listed again, ONLY through the declared portal_technician_id FK.
  accounts AS (
    SELECT
      'account:' || u.id::text AS user_key,
      pg_catalog.lower(n.full_name) AS sort_name,
      pg_catalog.concat_ws(' ', n.full_name, cr.display_name) AS search_name,
      pg_catalog.concat_ws(' ', u.email, cr.email,
        (SELECT pg_catalog.string_agg(la.wp_email, ' ')
         FROM eut_migration.legacy_accounts la WHERE la.auth_user_id = u.id)
      ) AS search_email,
      pg_catalog.concat_ws(' ', c.phone_e164, rc.phone_e164, cr.phone_e164,
        (SELECT pg_catalog.string_agg(ir.phone_e164, ' ')
         FROM eut_moderation.imported_user_registry ir
         WHERE ir.linked_auth_user_id = u.id
            OR (r.id IS NOT NULL AND ir.technician_record_id = r.id)),
        (SELECT pg_catalog.string_agg(d.contact_phone, ' ')
         FROM eut_migration.legacy_directory d
         JOIN eut_migration.legacy_accounts la
           ON la.source_key = d.source_key AND la.wp_user_id = d.wp_user_id
         WHERE la.auth_user_id = u.id)
      ) AS search_phone,
      pg_catalog.concat_ws(' ', t.city, t.state_uf, m.name, m.uf, cm.name, cm.uf) AS search_locality,
      rr.roles AS roles,
      CASE WHEN ba.user_id IS NOT NULL OR t.status::text = 'suspenso'
             OR (r.id IS NOT NULL AND (r.archived_at IS NOT NULL OR NOT r.admin_active))
           THEN 'SUSPENSO' ELSE 'ATIVO' END AS user_state,
      pg_catalog.jsonb_build_object(
        'user_key', 'account:' || u.id::text,
        'record_key', CASE WHEN t.id IS NULL THEN 'account:' || u.id::text
                          ELSE 'portal:' || t.id::text END,
        'auth_user_id', u.id, 'technician_id', t.id,
        'name', n.full_name, 'roles', rr.roles,
        'status', CASE WHEN ba.user_id IS NOT NULL OR t.status::text = 'suspenso'
                         OR (r.id IS NOT NULL AND (r.archived_at IS NOT NULL OR NOT r.admin_active))
                       THEN 'SUSPENSO' ELSE 'ATIVO' END,
        'email', u.email, 'professional_email', i.contact_email,
        'phone', c.phone_e164, 'linked_registry_phone', rc.phone_e164,
        'city', coalesce(m.name, t.city),
        'uf', coalesce(m.uf, t.state_uf),
        'city_ibge_id', r.city_ibge_id,
        'region', coalesce(r.region_approx, t.region),
        'category_slugs', coalesce(r.category_slugs, t.specialties, ARRAY[]::text[]),
        'service_slugs', coalesce(r.service_slugs, t.service_slugs, ARRAY[]::text[]),
        'address', pg_catalog.jsonb_build_object(
          'postal_code', i.address_postal_code, 'street', i.address_street,
          'number', i.address_number, 'complement', i.address_complement,
          'neighborhood', coalesce(i.address_neighborhood, t.neighborhood),
          'city', i.address_city, 'uf', i.address_uf
        ),
        'created_at', u.created_at, 'updated_at', coalesce(r.updated_at, t.updated_at, p.updated_at),
        'technical_status', t.status::text,
        'contact_suspended', rc.contact_suspended,
        'is_demo', r.is_demo,
        'linked_imports', coalesce((
          SELECT pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
            'record_key', 'imported:' || ir.id::text, 'source_id', ir.source_id,
            'technician_record_id', ir.technician_record_id,
            'name', ir.display_name, 'phone', ir.phone_e164,
            'role', ir.role, 'role_basis', ir.role_basis,
            'ddd', ir.ddd, 'region', ir.region_approx,
            'declared_uf', ir.declared_uf, 'import_sources', ir.import_sources,
            'status', CASE WHEN NOT ir.admin_active OR ir.blocked_on_import
                           THEN 'SUSPENSO' ELSE 'ATIVO' END,
            'created_at', ir.created_at, 'updated_at', ir.updated_at
          ) ORDER BY ir.id)
          FROM eut_moderation.imported_user_registry ir
          WHERE ir.linked_auth_user_id = u.id
             OR (r.id IS NOT NULL AND ir.technician_record_id = r.id)
        ), '[]'::jsonb),
        'linked_legacy_accounts', coalesce((
          SELECT pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
            'user_key', 'legacy-account:' || la.source_key || ':' || la.wp_user_id::text,
            'name', la.display_name, 'login', la.wp_login, 'email', la.wp_email,
            'roles', la.roles, 'claim_status', la.claim_status,
            'profiles', coalesce((
              SELECT pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
                'record_key', 'wp:' || d.kind || ':' || d.wp_post_id::text,
                'name', d.title, 'kind', d.kind, 'phone', d.contact_phone,
                'email', d.contact_email, 'specialty', d.specialty_title,
                'registry', (
                  SELECT pg_catalog.jsonb_build_object(
                    'record_key', 'registry:' || tr.id::text,
                    'name', tr.display_name, 'phone', trc.phone_e164,
                    'status', CASE WHEN tr.archived_at IS NOT NULL OR NOT tr.admin_active
                                   THEN 'SUSPENSO' ELSE 'ATIVO' END,
                    'technician_record_id', tr.id
                  )
                  FROM eut_moderation.admin_technician_records tr
                  LEFT JOIN eut_moderation.admin_technician_record_contacts trc
                    ON trc.record_id = tr.id
                  WHERE tr.origin = 'wordpress'
                    AND tr.source_id = d.source_key || ':' || d.wp_post_id::text
                )
              ) ORDER BY d.wp_post_id)
              FROM eut_migration.legacy_directory d
              WHERE d.source_key = la.source_key AND d.wp_user_id = la.wp_user_id
            ), '[]'::jsonb)
          ) ORDER BY la.source_key, la.wp_user_id)
          FROM eut_migration.legacy_accounts la WHERE la.auth_user_id = u.id
        ), '[]'::jsonb)
      ) || CASE WHEN cr.id IS NULL THEN '{}'::jsonb ELSE pg_catalog.jsonb_build_object(
        'linked_client', eut_moderation.client_record_link_projection(cr.id)
      ) END AS item
    FROM auth.users u
    LEFT JOIN eut_moderation.admin_client_record_links cl ON cl.auth_user_id=u.id
    LEFT JOIN eut_moderation.admin_client_records cr ON cr.id=cl.record_id
    LEFT JOIN public.eut_ibge_municipalities cm ON cm.id=cr.city_ibge_id
    LEFT JOIN public.profiles p ON p.id = u.id
    LEFT JOIN public.technicians t ON t.user_id = u.id
    LEFT JOIN eut_moderation.admin_technician_records r ON r.portal_technician_id = t.id
    LEFT JOIN public.eut_ibge_municipalities m ON m.id = r.city_ibge_id
    LEFT JOIN public.eut_technician_private_contacts c ON c.user_id = u.id
    LEFT JOIN eut_moderation.admin_technician_record_contacts rc ON rc.record_id = r.id
    LEFT JOIN eut_moderation.admin_technician_identity i ON i.record_key = 'portal:' || t.id::text
    LEFT JOIN eut_moderation.blocked_accounts ba ON ba.user_id = u.id
    CROSS JOIN LATERAL (
      SELECT coalesce(
        nullif(pg_catalog.btrim(p.full_name), ''),
        nullif(pg_catalog.btrim(t.display_name), ''),
        nullif(pg_catalog.btrim(u.raw_user_meta_data->>'full_name'), ''),
        'Conta sem nome'
      ) AS full_name
    ) n
    CROSS JOIN LATERAL (
      SELECT ARRAY(
        SELECT DISTINCT role_name FROM (
          SELECT ur.role::text AS role_name FROM public.user_roles ur WHERE ur.user_id = u.id
          UNION ALL SELECT 'tecnico'::text WHERE t.id IS NOT NULL
          UNION ALL SELECT pg_catalog.lower(pg_catalog.btrim(ir.role))
            FROM eut_moderation.imported_user_registry ir
            WHERE ir.linked_auth_user_id = u.id
          UNION ALL SELECT pg_catalog.lower(pg_catalog.btrim(x.role_name))
            FROM eut_migration.legacy_accounts la
            CROSS JOIN LATERAL pg_catalog.unnest(la.roles) AS x(role_name)
            WHERE la.auth_user_id = u.id
          UNION ALL SELECT CASE WHEN d.kind = 'candidate' THEN 'tecnico'
                                WHEN d.kind = 'employer' THEN 'cliente' END
            FROM eut_migration.legacy_directory d
            JOIN eut_migration.legacy_accounts la
              ON la.source_key = d.source_key AND la.wp_user_id = d.wp_user_id
            WHERE la.auth_user_id = u.id AND d.kind IN ('candidate', 'employer')
        ) declared_roles WHERE role_name IS NOT NULL
          AND pg_catalog.btrim(role_name) <> '' ORDER BY role_name
      )::text[] AS roles
    ) rr
  ),
  -- A registry row has its own stable identity until an explicit portal FK links it.
  -- No matching by phone, e-mail, name, DDD or guessed municipality.
  registry AS (
    SELECT
      'registry:' || r.id::text AS user_key,
      pg_catalog.lower(r.display_name) AS sort_name,
      r.display_name AS search_name,
      CASE WHEN i.record_key IS NOT NULL THEN i.contact_email
           ELSE ld.contact_email END AS search_email,
      pg_catalog.concat_ws(' ', c.phone_e164,
        (SELECT pg_catalog.string_agg(ir.phone_e164, ' ')
         FROM eut_moderation.imported_user_registry ir
         WHERE ir.technician_record_id = r.id)
      ) AS search_phone,
      pg_catalog.concat_ws(' ', m.name, m.uf, r.region_approx, r.ddd) AS search_locality,
      ARRAY['tecnico']::text[] AS roles,
      CASE WHEN r.archived_at IS NOT NULL OR NOT r.admin_active
           THEN 'SUSPENSO' ELSE 'ATIVO' END AS user_state,
      pg_catalog.jsonb_build_object(
        'user_key', 'registry:' || r.id::text,
        'record_key', 'registry:' || r.id::text,
        'auth_user_id', NULL, 'technician_id', r.id,
        'name', r.display_name, 'roles', ARRAY['tecnico']::text[],
        'status', CASE WHEN r.archived_at IS NOT NULL OR NOT r.admin_active
                       THEN 'SUSPENSO' ELSE 'ATIVO' END,
        'email', CASE WHEN i.record_key IS NOT NULL THEN i.contact_email
                      ELSE ld.contact_email END,
        'phone', c.phone_e164,
        'city', m.name, 'uf', m.uf, 'city_ibge_id', r.city_ibge_id,
        'region', r.region_approx, 'ddd', r.ddd,
        'category_slugs', r.category_slugs, 'service_slugs', r.service_slugs,
        'address', pg_catalog.jsonb_build_object(
          'postal_code', i.address_postal_code, 'street', i.address_street,
          'number', i.address_number, 'complement', i.address_complement,
          'neighborhood', i.address_neighborhood, 'city', i.address_city, 'uf', i.address_uf
        ),
        'created_at', r.created_at, 'updated_at', r.updated_at,
        'contact_suspended', c.contact_suspended, 'is_demo', r.is_demo,
        'archived', r.archived_at IS NOT NULL,
        'linked_imports', coalesce((
          SELECT pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
            'record_key', 'imported:' || ir.id::text, 'source_id', ir.source_id,
            'phone', ir.phone_e164, 'role', ir.role, 'role_basis', ir.role_basis,
            'status', CASE WHEN NOT ir.admin_active OR ir.blocked_on_import
                           THEN 'SUSPENSO' ELSE 'ATIVO' END,
            'import_sources', ir.import_sources
          ) ORDER BY ir.id)
          FROM eut_moderation.imported_user_registry ir
          WHERE ir.technician_record_id = r.id
        ), '[]'::jsonb)
      ) AS item
    FROM eut_moderation.admin_technician_records r
    LEFT JOIN public.technicians linked ON linked.id = r.portal_technician_id
    LEFT JOIN public.eut_ibge_municipalities m ON m.id = r.city_ibge_id
    LEFT JOIN eut_moderation.admin_technician_record_contacts c ON c.record_id = r.id
    LEFT JOIN eut_moderation.admin_technician_identity i ON i.record_key = 'registry:' || r.id::text
    LEFT JOIN eut_migration.legacy_directory ld
      ON r.origin = 'wordpress'
      AND r.source_id ~ '^wordpress_20261108:[0-9]{1,9}$'
      AND ld.source_key = 'wordpress_20261108'
      AND ld.wp_post_id = CASE
        WHEN r.source_id ~ '^wordpress_20261108:[0-9]{1,9}$'
          THEN pg_catalog.split_part(r.source_id, ':', 2)::bigint
        ELSE NULL::bigint
      END
      AND ld.kind = 'candidate'
    WHERE linked.id IS NULL
      AND NOT EXISTS (
        SELECT 1 FROM eut_moderation.imported_user_registry ir
        WHERE ir.technician_record_id = r.id AND ir.linked_auth_user_id IS NOT NULL
      )
      -- Existing WordPress registry profile belongs to a legacy account through
      -- its exact source_key/wp_post_id, never through name/phone matching.
      AND ld.wp_post_id IS NULL
  ),
  -- WordPress people without an imported registry identity remain users to
  -- manage; employers are clients, candidates are technicians. Demonstrations
  -- are marked, not activated. Import provenance is not a user role.
  historical AS (
    SELECT
      'wp:' || h.kind || ':' || h.wp_post_id::text AS user_key,
      pg_catalog.lower(n.full_name) AS sort_name,
      n.full_name AS search_name,
      CASE WHEN i.record_key IS NOT NULL THEN i.contact_email
           ELSE ld.contact_email END AS search_email,
      ld.contact_phone AS search_phone,
      pg_catalog.concat_ws(' ', h.location1, h.location2, h.location3) AS search_locality,
      CASE WHEN h.kind = 'candidate' THEN ARRAY['tecnico']::text[]
           ELSE ARRAY['cliente']::text[] END AS roles,
      CASE WHEN h.demo_candidate OR coalesce(tm.record_state, em.record_state) = 'excluido'
           THEN 'SUSPENSO' ELSE 'ATIVO' END AS user_state,
      pg_catalog.jsonb_build_object(
        'user_key', 'wp:' || h.kind || ':' || h.wp_post_id::text,
        'record_key', 'wp:' || h.kind || ':' || h.wp_post_id::text,
        'auth_user_id', NULL, 'technician_id', NULL,
        'name', n.full_name,
        'roles', CASE WHEN h.kind = 'candidate' THEN ARRAY['tecnico']::text[]
                      ELSE ARRAY['cliente']::text[] END,
        'status', CASE WHEN h.demo_candidate OR coalesce(tm.record_state, em.record_state) = 'excluido'
                       THEN 'SUSPENSO' ELSE 'ATIVO' END,
        'email', CASE WHEN i.record_key IS NOT NULL THEN i.contact_email
                      ELSE ld.contact_email END,
        'phone', ld.contact_phone,
        'city', NULL, 'uf', NULL, 'city_ibge_id', NULL,
        'localidade_informada', pg_catalog.concat_ws(' ', h.location1, h.location2, h.location3),
        'specialty_label', h.specialty_title,
        'category_slugs', ARRAY[]::text[], 'service_slugs', ARRAY[]::text[],
        'created_at', NULL, 'imported_at', h.imported_at,
        'updated_at', coalesce(tm.updated_at, em.updated_at),
        'is_demo', h.demo_candidate
      ) AS item
    FROM public.legacy_review_profiles h
    LEFT JOIN eut_migration.legacy_directory ld
      ON ld.source_key = h.source_key AND ld.wp_post_id = h.wp_post_id
         AND ld.kind = h.kind
    LEFT JOIN public.eut_legacy_profile_management tm
      ON tm.source_key = h.source_key AND tm.wp_post_id = h.wp_post_id
         AND h.kind = 'candidate'
    LEFT JOIN public.eut_legacy_employer_management em
      ON em.source_key = h.source_key AND em.wp_post_id = h.wp_post_id
         AND h.kind = 'employer'
    LEFT JOIN eut_moderation.admin_technician_identity i
      ON i.record_key = 'wp:candidate:' || h.wp_post_id::text AND h.kind = 'candidate'
    CROSS JOIN LATERAL (
      SELECT coalesce(
        nullif(pg_catalog.btrim(tm.corrected_name), ''),
        nullif(pg_catalog.btrim(em.corrected_name), ''),
        nullif(pg_catalog.btrim(h.title), ''),
        'Usuário sem nome'
      ) AS full_name
    ) n
    WHERE h.source_key = 'wordpress_20261108'
      AND h.kind IN ('candidate', 'employer')
      AND NOT EXISTS (
        SELECT 1 FROM eut_moderation.admin_technician_records r
        WHERE r.origin = 'wordpress'
          AND r.source_id = h.source_key || ':' || h.wp_post_id::text
      )
      -- An exact WP post/account foreign key means the post is a profile
      -- of legacy_accounts (or an Auth-linked legacy account), not another user.
      AND NOT EXISTS (
        SELECT 1 FROM eut_migration.legacy_directory d
        JOIN eut_migration.legacy_accounts la
          ON la.source_key = d.source_key AND la.wp_user_id = d.wp_user_id
        WHERE d.source_key = h.source_key AND d.wp_post_id = h.wp_post_id
      )
  ),
  -- Imported registry entries without either established Auth/technical FK.
  imported AS (
    SELECT
      'imported:' || ir.id::text AS user_key,
      pg_catalog.lower(ir.display_name) AS sort_name,
      ir.display_name AS search_name,
      NULL::text AS search_email,
      ir.phone_e164 AS search_phone,
      pg_catalog.concat_ws(' ', ir.ddd, ir.region_approx, ir.declared_uf) AS search_locality,
      CASE WHEN pg_catalog.btrim(ir.role) = '' THEN ARRAY[]::text[]
           ELSE ARRAY[pg_catalog.lower(pg_catalog.btrim(ir.role))]::text[] END AS roles,
      CASE WHEN NOT ir.admin_active OR ir.blocked_on_import
           THEN 'SUSPENSO' ELSE 'ATIVO' END AS user_state,
      pg_catalog.jsonb_build_object(
        'user_key', 'imported:' || ir.id::text,
        'record_key', 'imported:' || ir.id::text,
        'auth_user_id', NULL, 'technician_id', NULL,
        'name', ir.display_name,
        'roles', CASE WHEN pg_catalog.btrim(ir.role) = '' THEN ARRAY[]::text[]
                      ELSE ARRAY[pg_catalog.lower(pg_catalog.btrim(ir.role))]::text[] END,
        'status', CASE WHEN NOT ir.admin_active OR ir.blocked_on_import
                       THEN 'SUSPENSO' ELSE 'ATIVO' END,
        'email', NULL, 'phone', ir.phone_e164,
        'ddd', ir.ddd, 'region', ir.region_approx, 'declared_uf', ir.declared_uf,
        'import_sources', ir.import_sources, 'role_basis', ir.role_basis,
        'source_id', ir.source_id,
        'created_at', ir.created_at, 'updated_at', ir.updated_at
      ) AS item
    FROM eut_moderation.imported_user_registry ir
    WHERE ir.linked_auth_user_id IS NULL AND ir.technician_record_id IS NULL
  ),
  -- Legacy WP login identities with nested profiles linked by real FK.
  legacy_accounts AS (
    SELECT
      'legacy-account:' || la.source_key || ':' || la.wp_user_id::text AS user_key,
      pg_catalog.lower(n.full_name) AS sort_name,
      n.full_name AS search_name,
      la.wp_email AS search_email,
      (SELECT pg_catalog.string_agg(d.contact_phone, ' ')
       FROM eut_migration.legacy_directory d
       WHERE d.source_key = la.source_key AND d.wp_user_id = la.wp_user_id) AS search_phone,
      (SELECT pg_catalog.string_agg(pg_catalog.concat_ws(' ',d.location1,d.location2,d.location3),' ')
       FROM eut_migration.legacy_directory d
       WHERE d.source_key = la.source_key AND d.wp_user_id = la.wp_user_id) AS search_locality,
      rr.roles AS roles,
      'ATIVO'::text AS user_state,
      pg_catalog.jsonb_build_object(
        'user_key', 'legacy-account:' || la.source_key || ':' || la.wp_user_id::text,
        'record_key', 'legacy-account:' || la.source_key || ':' || la.wp_user_id::text,
        'auth_user_id', NULL, 'technician_id', NULL,
        'name', n.full_name, 'roles', rr.roles, 'status', 'ATIVO',
        'email', la.wp_email, 'login', la.wp_login, 'legacy_roles', la.roles,
        'claim_status', la.claim_status, 'imported_at', la.imported_at,
        'profiles', coalesce((
          SELECT pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
            'record_key', 'wp:' || d.kind || ':' || d.wp_post_id::text,
            'name', d.title, 'kind', d.kind, 'phone', d.contact_phone,
            'email', d.contact_email, 'specialty', d.specialty_title,
            'registry', (
              SELECT pg_catalog.jsonb_build_object(
                'record_key', 'registry:' || tr.id::text,
                'name', tr.display_name, 'phone', trc.phone_e164,
                'status', CASE WHEN tr.archived_at IS NOT NULL OR NOT tr.admin_active
                               THEN 'SUSPENSO' ELSE 'ATIVO' END,
                'technician_record_id', tr.id
              )
              FROM eut_moderation.admin_technician_records tr
              LEFT JOIN eut_moderation.admin_technician_record_contacts trc
                ON trc.record_id = tr.id
              WHERE tr.origin = 'wordpress'
                AND tr.source_id = d.source_key || ':' || d.wp_post_id::text
            ),
            'location', pg_catalog.concat_ws(' ',d.location1,d.location2,d.location3),
            'source_status', d.source_status, 'review_status', d.review_status
          ) ORDER BY d.wp_post_id)
          FROM eut_migration.legacy_directory d
          WHERE d.source_key = la.source_key AND d.wp_user_id = la.wp_user_id
        ), '[]'::jsonb)
      ) AS item
    FROM eut_migration.legacy_accounts la
    CROSS JOIN LATERAL (
      SELECT coalesce(nullif(pg_catalog.btrim(la.display_name), ''),
                      nullif(pg_catalog.btrim(la.wp_login), ''),
                      'Usuário sem nome') AS full_name
    ) n
    CROSS JOIN LATERAL (
      SELECT ARRAY(
        SELECT DISTINCT role_name FROM (
          SELECT pg_catalog.lower(pg_catalog.btrim(x.role_name)) AS role_name
          FROM pg_catalog.unnest(la.roles) AS x(role_name)
          UNION ALL
          SELECT CASE WHEN d.kind = 'candidate' THEN 'tecnico'
                      WHEN d.kind = 'employer' THEN 'cliente' END
          FROM eut_migration.legacy_directory d
          WHERE d.source_key = la.source_key AND d.wp_user_id = la.wp_user_id
            AND d.kind IN ('candidate', 'employer')
        ) declared WHERE role_name IS NOT NULL
          AND pg_catalog.btrim(role_name) <> '' ORDER BY role_name
      )::text[] AS roles
    ) rr
    WHERE la.auth_user_id IS NULL
  ),
  -- Suppress only the exact manual record represented by an existing linked account.
  -- If the account was physically deleted, retain the historical link and the otherwise orphaned ficha.
  manual_clients AS (
    SELECT
      'client-record:' || cr.id::text AS user_key,
      pg_catalog.lower(cr.display_name) AS sort_name,
      cr.display_name AS search_name,
      cr.email AS search_email,
      cr.phone_e164 AS search_phone,
      pg_catalog.concat_ws(' ', m.name, m.uf) AS search_locality,
      ARRAY['cliente']::text[] AS roles,
      CASE WHEN cr.archived_at IS NOT NULL OR NOT cr.admin_active
        THEN 'SUSPENSO' ELSE 'ATIVO' END AS user_state,
      pg_catalog.jsonb_build_object(
        'user_key', 'client-record:' || cr.id::text,
        'record_key', 'client-record:' || cr.id::text,
        'auth_user_id', NULL::uuid, 'technician_id', NULL::uuid,
        'name', cr.display_name, 'roles', ARRAY['cliente']::text[],
        'origin', 'manual',
        'status', CASE WHEN cr.archived_at IS NOT NULL OR NOT cr.admin_active
          THEN 'SUSPENSO' ELSE 'ATIVO' END,
        'email', cr.email, 'phone', cr.phone_e164,
        'city', m.name, 'uf', m.uf, 'city_ibge_id', cr.city_ibge_id,
        'revision', cr.revision, 'admin_active', cr.admin_active,
        'archived', cr.archived_at IS NOT NULL,
        'contact_restricted', eut_moderation.client_record_phone_blocked(cr.phone_e164),
        'created_at', cr.created_at, 'updated_at', cr.updated_at
      ) || CASE WHEN cl.record_id IS NULL THEN '{}'::jsonb ELSE pg_catalog.jsonb_build_object('linked_account_missing',true) END AS item
    FROM eut_moderation.admin_client_records cr
    LEFT JOIN public.eut_ibge_municipalities m ON m.id = cr.city_ibge_id
    LEFT JOIN eut_moderation.admin_client_record_links cl ON cl.record_id=cr.id
    LEFT JOIN auth.users linked_user ON linked_user.id=cl.auth_user_id
    WHERE linked_user.id IS NULL
  ),
  unioned AS (
    SELECT * FROM accounts
    UNION ALL SELECT * FROM registry
    UNION ALL SELECT * FROM historical
    UNION ALL SELECT * FROM imported
    UNION ALL SELECT * FROM legacy_accounts
    UNION ALL SELECT * FROM manual_clients
  ),
  eligible AS (
    SELECT * FROM unioned x
    WHERE (v_state = 'todos' OR pg_catalog.lower(x.user_state) = v_state)
      AND (v_role = 'todos' OR v_role = ANY(x.roles))
      AND (v_search = ''
        OR pg_catalog.strpos(pg_catalog.lower(x.search_name), v_search) > 0
        OR pg_catalog.strpos(pg_catalog.lower(coalesce(x.search_email, '')), v_search) > 0
        OR pg_catalog.strpos(pg_catalog.lower(coalesce(x.search_locality, '')), v_search) > 0
        OR pg_catalog.strpos(x.user_key, v_search) > 0
        OR pg_catalog.strpos(coalesce(x.item->'linked_client'->>'record_key',''), v_search) > 0
        OR (pg_catalog.char_length(v_digits) >= 3
            AND pg_catalog.strpos(
              pg_catalog.regexp_replace(coalesce(x.search_phone, ''), '[^0-9]', '', 'g'),
              v_digits
            ) > 0))
  ),
  numbered AS (
    SELECT pg_catalog.row_number() OVER (ORDER BY z.sort_name, z.user_key) AS position,
           z.sort_name, z.user_key, z.item
    FROM (
      SELECT sort_name, user_key, item FROM eligible e
      WHERE _after_name IS NULL
        OR (e.sort_name, e.user_key) > (_after_name, _after_key)
      ORDER BY sort_name, user_key
      LIMIT (_limit + 1)
    ) z
  )
  SELECT
    (SELECT pg_catalog.count(*)::bigint FROM eligible),
    coalesce(
      pg_catalog.jsonb_agg(n.item ORDER BY n.position)
        FILTER (WHERE n.position <= _limit), '[]'::jsonb),
    coalesce(pg_catalog.bool_or(n.position > _limit), false),
    pg_catalog.max(n.sort_name) FILTER (WHERE n.position = _limit),
    pg_catalog.max(n.user_key) FILTER (WHERE n.position = _limit)
  INTO v_total, v_items, v_more, v_next_name, v_next_key
  FROM numbered n;

  RETURN pg_catalog.jsonb_build_object(
    'total', v_total, 'limit', _limit, 'items', v_items, 'has_more', v_more,
    'next_cursor', CASE WHEN v_more THEN
      pg_catalog.jsonb_build_object('after_name', v_next_name, 'after_key', v_next_key)
    ELSE NULL END
  );
END;
$rpc$;
COMMIT;
