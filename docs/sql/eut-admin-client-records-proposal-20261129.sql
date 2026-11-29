-- A1.2 — PROPOSAL ONLY; not installed, not an automatic Supabase migration.
-- Only apply to a brand-new isolated staging fixture or after explicit
-- production approval, current-schema preflight, backup and rollback review.
BEGIN;

-- A dedicated entity: neither an import nor an Auth account.
CREATE TABLE eut_moderation.admin_client_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  revision bigint NOT NULL DEFAULT 1 CHECK (revision > 0),
  display_name text NOT NULL CHECK (char_length(display_name) BETWEEN 3 AND 120),
  city_ibge_id integer REFERENCES public.eut_ibge_municipalities(id) ON DELETE RESTRICT,
  email text CHECK (email IS NULL OR (email=lower(btrim(email)) AND char_length(email)<=254)),
  phone_e164 text CHECK (phone_e164 IS NULL OR phone_e164 ~ '^[+]55[1-9]{2}[2-9][0-9]{7,8}$'),
  admin_active boolean NOT NULL DEFAULT true,
  archived_at timestamptz,
  active_before_archive boolean,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK ((archived_at IS NULL) = (active_before_archive IS NULL)),
  CHECK (archived_at IS NULL OR NOT admin_active)
);
-- Archived and suspended records still reserve their contact; no silent reuse.
CREATE UNIQUE INDEX admin_client_records_email_unique ON eut_moderation.admin_client_records(email) WHERE email IS NOT NULL;
CREATE UNIQUE INDEX admin_client_records_phone_unique ON eut_moderation.admin_client_records(phone_e164) WHERE phone_e164 IS NOT NULL;
ALTER TABLE eut_moderation.admin_client_records ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON eut_moderation.admin_client_records FROM PUBLIC, anon, authenticated;

-- Successful commands only; command and audit commit atomically with the row.
-- Never retain the plain request, a person's name, email or phone in this ledger.
CREATE TABLE eut_moderation.admin_client_record_commands (
  request_id uuid PRIMARY KEY,
  actor_id uuid NOT NULL,
  fingerprint bytea NOT NULL CHECK (octet_length(fingerprint)=32),
  record_id uuid NOT NULL REFERENCES eut_moderation.admin_client_records(id) ON DELETE RESTRICT,
  committed_revision bigint NOT NULL,
  result jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE eut_moderation.admin_client_record_commands ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON eut_moderation.admin_client_record_commands FROM PUBLIC, anon, authenticated;

-- Central audit rather than mislabel a manual client record as an account.
-- Reject drift instead of silently broadening/replacing an unknown constraint.
DO $preflight$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint c
    WHERE c.conrelid='public.eut_admin_management_log'::regclass
      AND c.conname='eut_admin_management_log_target_type_check'
      AND pg_catalog.pg_get_constraintdef(c.oid) =
        'CHECK ((target_type = ANY (ARRAY[''technician''::text, ''legacy_review''::text, ''account''::text])))'
  ) THEN
    RAISE EXCEPTION 'Contrato de auditoria divergente; revisar proposta antes de instalar';
  END IF;
END $preflight$;
ALTER TABLE public.eut_admin_management_log DROP CONSTRAINT eut_admin_management_log_target_type_check;
ALTER TABLE public.eut_admin_management_log ADD CONSTRAINT eut_admin_management_log_target_type_check
  CHECK (target_type = ANY (ARRAY['technician'::text,'legacy_review'::text,'account'::text,'client_record'::text]));

CREATE FUNCTION eut_moderation.assert_client_record_admin() RETURNS uuid
LANGUAGE plpgsql STABLE SET search_path='pg_catalog' AS $f$
DECLARE v_actor uuid:=auth.uid();
BEGIN
  IF v_actor IS NULL OR NOT public.has_role(v_actor,'admin'::public.app_role)
    OR NOT public.eut_account_operational()
    OR NOT EXISTS (
      SELECT 1 FROM auth.users u WHERE u.id=v_actor
      AND u.email_confirmed_at IS NOT NULL AND u.deleted_at IS NULL
      AND (u.banned_until IS NULL OR u.banned_until<=now())
    ) THEN
    RAISE EXCEPTION 'Acesso administrativo não autorizado' USING ERRCODE='42501';
  END IF;
  RETURN v_actor;
END $f$;
REVOKE ALL ON FUNCTION eut_moderation.assert_client_record_admin() FROM PUBLIC, anon, authenticated;

-- Only normalize a complete, unambiguous Brazilian number, never guess DDD.
CREATE FUNCTION eut_moderation.client_record_phone_digits(_value text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path='pg_catalog' AS $f$
  WITH cleaned AS (
    SELECT regexp_replace(coalesce(_value,''),'[^0-9]','','g') AS d
    WHERE btrim(coalesce(_value,'')) ~ '^[+]?[0-9 ().-]+$'
  )
  SELECT CASE
    WHEN d ~ '^[1-9]{2}[2-9][0-9]{7,8}$' THEN '55'||d
    WHEN d ~ '^55[1-9]{2}[2-9][0-9]{7,8}$' THEN d
    ELSE NULL END FROM cleaned;
$f$;
REVOKE ALL ON FUNCTION eut_moderation.client_record_phone_digits(text) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION eut_moderation.client_record_phone_blocked(_phone text) RETURNS boolean
LANGUAGE sql STABLE SET search_path='pg_catalog' AS $f$
  SELECT EXISTS (SELECT 1 FROM eut_moderation.blocked_phones b
    WHERE b.phone_digits=eut_moderation.client_record_phone_digits(_phone));
$f$;
REVOKE ALL ON FUNCTION eut_moderation.client_record_phone_blocked(text) FROM PUBLIC, anon, authenticated;

-- Read-only comparison across known sources. No matching creates a link.
-- Same-source uniqueness is enforced by indexes; concurrent legacy/import
-- writers need reconciliation because they do not share this new RPC's locks.
CREATE FUNCTION eut_moderation.client_record_conflict(_id uuid,_email text,_phone text) RETURNS boolean
LANGUAGE sql STABLE SET search_path='pg_catalog' AS $f$
  SELECT
    (_email IS NOT NULL AND (
      EXISTS (SELECT 1 FROM eut_moderation.admin_client_records r WHERE r.id<>_id AND r.email=_email)
      OR EXISTS (SELECT 1 FROM auth.users u WHERE lower(btrim(u.email))=_email)
      OR EXISTS (SELECT 1 FROM eut_moderation.admin_technician_identity i WHERE lower(btrim(i.contact_email))=_email)
      OR EXISTS (SELECT 1 FROM eut_migration.legacy_accounts a WHERE lower(btrim(a.wp_email))=_email)
      OR EXISTS (SELECT 1 FROM eut_migration.legacy_directory d WHERE lower(btrim(d.contact_email))=_email)
    ))
    OR (_phone IS NOT NULL AND (
      EXISTS (SELECT 1 FROM eut_moderation.admin_client_records r WHERE r.id<>_id AND r.phone_e164=_phone)
      OR EXISTS (SELECT 1 FROM eut_moderation.imported_user_registry i WHERE i.phone_e164=_phone)
      OR EXISTS (SELECT 1 FROM public.eut_technician_private_contacts c WHERE c.phone_e164=_phone)
      OR EXISTS (SELECT 1 FROM eut_moderation.admin_technician_record_contacts c WHERE c.phone_e164=_phone)
      OR EXISTS (SELECT 1 FROM auth.users u WHERE eut_moderation.client_record_phone_digits(u.phone)=substring(_phone FROM 2))
      OR EXISTS (SELECT 1 FROM eut_migration.legacy_directory d
        WHERE eut_moderation.client_record_phone_digits(d.contact_phone)=substring(_phone FROM 2))
    ));
$f$;
REVOKE ALL ON FUNCTION eut_moderation.client_record_conflict(uuid,text,text) FROM PUBLIC, anon, authenticated;

-- Exact read, only by UUID, not by phone/name matches; explicit private exposure
-- to verified operational admin. Never invoke from public routes or SSR.
CREATE FUNCTION public.eut_admin_client_record_get(_record_id uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='pg_catalog' AS $f$
DECLARE v_result jsonb;
BEGIN
  PERFORM eut_moderation.assert_client_record_admin();
  SELECT jsonb_build_object(
    'record_key','client-record:'||r.id::text,'record_id',r.id,'revision',r.revision,
    'role','cliente','origin','manual','name',r.display_name,
    'city_ibge_id',r.city_ibge_id,'city',m.name,'uf',m.uf,
    'email',r.email,'phone',r.phone_e164,
    'admin_active',r.admin_active,'archived',r.archived_at IS NOT NULL,
    'contact_restricted',eut_moderation.client_record_phone_blocked(r.phone_e164),
    'auth_user_id',NULL::uuid,'created_at',r.created_at,'updated_at',r.updated_at
  ) INTO v_result
  FROM eut_moderation.admin_client_records r
  LEFT JOIN public.eut_ibge_municipalities m ON m.id=r.city_ibge_id
  WHERE r.id=_record_id;
  IF v_result IS NULL THEN RAISE EXCEPTION 'Ficha de cliente não localizada' USING ERRCODE='P0002'; END IF;
  RETURN v_result;
END $f$;
REVOKE ALL ON FUNCTION public.eut_admin_client_record_get(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.eut_admin_client_record_get(uuid) TO authenticated;

-- One atomic command. No Auth, consent, account linking, public contact or
-- role mutation. The caller re-reads the UUID after success or an uncertain result.
CREATE FUNCTION public.eut_admin_client_record_command(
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
    IF v_old.admin_active OR v_restricted OR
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
REVOKE ALL ON FUNCTION public.eut_admin_client_record_command(uuid,text,uuid,bigint,jsonb,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.eut_admin_client_record_command(uuid,text,uuid,bigint,jsonb,text) TO authenticated;

COMMIT;
