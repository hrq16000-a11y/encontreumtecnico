-- A1.5 PROPOSAL ONLY. Depends on approved A1.2 + A1.3. Do not install in production.
-- A proof is NOT a link, login, role, consent for marketing, or entitlement.
BEGIN;
DO $preflight$
BEGIN
  IF to_regclass('eut_moderation.admin_client_records') IS NULL
     OR to_regprocedure('eut_moderation.assert_client_record_admin()') IS NULL
     OR to_regprocedure('eut_moderation.client_record_phone_blocked(text)') IS NULL
     OR to_regprocedure('auth.jwt()') IS NULL
     OR to_regclass('auth.sessions') IS NULL
     OR to_regprocedure('public.eut_admin_users_unified_360(text,text,text,integer,text,text)') IS NULL
  THEN RAISE EXCEPTION 'Dependências A1.2/A1.3/Auth não confirmadas'; END IF;
END $preflight$;

CREATE TABLE eut_moderation.admin_client_link_proofs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  record_id uuid NOT NULL REFERENCES eut_moderation.admin_client_records(id) ON DELETE RESTRICT,
  record_revision bigint NOT NULL CHECK(record_revision>0),
  -- Deliberately no FK to auth.users: do not obstruct independent account deletion.
  target_auth_id uuid NOT NULL,
  issued_by uuid NOT NULL CHECK(issued_by<>target_auth_id),
  method text NOT NULL CHECK(method IN ('verified_existing_channel','verified_in_person')),
  state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','accepted','revoked','expired')),
  token_digest bytea CHECK(token_digest IS NULL OR octet_length(token_digest)=32),
  issued_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL CHECK(expires_at>issued_at AND expires_at<=issued_at+interval '20 minutes'),
  accepted_at timestamptz,
  revoked_by uuid,
  revoked_at timestamptz,
  CHECK((state='pending')=(token_digest IS NOT NULL)),
  CHECK(state<>'pending' OR accepted_at IS NULL),
  CHECK(state<>'accepted' OR accepted_at IS NOT NULL),
  CHECK((state='revoked')=(revoked_by IS NOT NULL AND revoked_at IS NOT NULL))
);
-- One live proof per record and per candidate account. Expired proofs are
-- transitioned only during a new issuance or explicit revocation; never deleted.
CREATE UNIQUE INDEX admin_client_link_proofs_record_live
  ON eut_moderation.admin_client_link_proofs(record_id) WHERE state IN ('pending','accepted');
CREATE UNIQUE INDEX admin_client_link_proofs_auth_live
  ON eut_moderation.admin_client_link_proofs(target_auth_id) WHERE state IN ('pending','accepted');
ALTER TABLE eut_moderation.admin_client_link_proofs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON eut_moderation.admin_client_link_proofs FROM PUBLIC, anon, authenticated;

-- Do not rely on editable metadata or a stale JWT alone. Verify the exact
-- session UUID against Auth's current sessions table, including expiry.
CREATE FUNCTION eut_moderation.client_link_session_live(_actor uuid) RETURNS boolean
LANGUAGE plpgsql STABLE SET search_path='pg_catalog' AS $f$
DECLARE s text:=auth.jwt()->>'session_id';
BEGIN
  IF _actor IS NULL OR _actor IS DISTINCT FROM auth.uid() OR s IS NULL
    OR s !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
  THEN RETURN false; END IF;
  RETURN EXISTS(SELECT 1 FROM auth.sessions x WHERE x.id=s::uuid AND x.user_id=_actor
    AND (x.not_after IS NULL OR x.not_after>now()));
END $f$;
REVOKE ALL ON FUNCTION eut_moderation.client_link_session_live(uuid) FROM PUBLIC, anon, authenticated;

-- Restrict the first integration to existing client-only identities. Dual role
-- accounts need separate reconciliation; no role insert or account mutation.
CREATE FUNCTION eut_moderation.client_link_candidate_eligible(_target uuid) RETURNS boolean
LANGUAGE sql STABLE SET search_path='pg_catalog' AS $f$
  SELECT EXISTS(
    SELECT 1 FROM auth.users u WHERE u.id=_target
      AND u.email_confirmed_at IS NOT NULL AND u.deleted_at IS NULL
      AND u.is_anonymous IS FALSE
      AND (u.banned_until IS NULL OR u.banned_until<=now())
      AND public.has_role(u.id,'cliente'::public.app_role)
      AND NOT public.has_role(u.id,'admin'::public.app_role)
      AND NOT public.has_role(u.id,'tecnico'::public.app_role)
      AND NOT EXISTS(SELECT 1 FROM eut_moderation.blocked_accounts b WHERE b.user_id=u.id)
      AND NOT eut_moderation.client_record_phone_blocked(u.phone)
      AND NOT EXISTS(
        SELECT 1 FROM public.eut_technician_private_contacts c WHERE c.user_id=u.id
          AND eut_moderation.client_record_phone_blocked(c.phone_e164)));
$f$;
REVOKE ALL ON FUNCTION eut_moderation.client_link_candidate_eligible(uuid) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION eut_moderation.assert_client_link_admin() RETURNS uuid
LANGUAGE plpgsql STABLE SET search_path='pg_catalog' AS $f$
DECLARE a uuid:=eut_moderation.assert_client_record_admin();
BEGIN
  IF NOT eut_moderation.client_link_session_live(a)
     OR NOT EXISTS(SELECT 1 FROM auth.users u WHERE u.id=a AND u.is_anonymous IS FALSE)
  THEN RAISE EXCEPTION 'Sessão administrativa não confirmada' USING ERRCODE='42501'; END IF;
  RETURN a;
END $f$;
REVOKE ALL ON FUNCTION eut_moderation.assert_client_link_admin() FROM PUBLIC, anon, authenticated;

-- Admin explicitly attests independent record-holder verification. The SQL
-- cannot independently validate a human attestation, and approval is NOT enough.
-- Secret is returned once (no out-of-band messages from the backend), hashed at
-- rest, never in audit, URLs, analytics, or list responses. UI/handoff pending.
CREATE FUNCTION public.eut_admin_client_link_proof_issue(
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
  IF NOT r.admin_active OR r.archived_at IS NOT NULL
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
REVOKE ALL ON FUNCTION public.eut_admin_client_link_proof_issue(uuid,bigint,uuid,text,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.eut_admin_client_link_proof_issue(uuid,bigint,uuid,text,boolean) TO authenticated;

-- Claimant must explicitly confirm with the original chosen account and an
-- active authenticated session AND the separately delivered secret. No record
-- ID, name, phone, e-mail, candidate information or digest is returned.
CREATE FUNCTION public.eut_client_link_proof_accept(_proof_id uuid,_secret text,_confirm boolean)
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
  UPDATE eut_moderation.admin_client_link_proofs SET state='accepted',accepted_at=t,token_digest=NULL
    WHERE id=p.id AND state='pending';
  IF NOT FOUND THEN RAISE EXCEPTION 'Prova indisponível ou inválida' USING ERRCODE='42501'; END IF;
  INSERT INTO public.eut_admin_management_log(actor_id,target_type,target_key,action,reason,before_state,after_state)
    VALUES(a,'client_record','client-record:'||r.id::text,'link_proof_accepted','Confirmação explícita pelo titular autenticado',
      jsonb_build_object('proof_id',p.id,'state','pending'),jsonb_build_object('proof_id',p.id,'state','accepted','revision',r.revision));
  RETURN jsonb_build_object('accepted',true,'linked',false);
END $f$;
REVOKE ALL ON FUNCTION public.eut_client_link_proof_accept(uuid,text,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.eut_client_link_proof_accept(uuid,text,boolean) TO authenticated;

-- Admin read-back deliberately excludes the token/digest. Ready means proof
-- only, not an active association; a future command must recheck atomically.
CREATE FUNCTION public.eut_admin_client_link_proof_get(_proof_id uuid)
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
      AND eut_moderation.client_link_candidate_eligible(p.target_auth_id),
    'linked',false) INTO result
  FROM eut_moderation.admin_client_link_proofs p
  JOIN eut_moderation.admin_client_records r ON r.id=p.record_id WHERE p.id=_proof_id;
  IF result IS NULL THEN RAISE EXCEPTION 'Prova não localizada' USING ERRCODE='P0002'; END IF;
  RETURN result;
END $f$;
REVOKE ALL ON FUNCTION public.eut_admin_client_link_proof_get(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.eut_admin_client_link_proof_get(uuid) TO authenticated;

CREATE FUNCTION public.eut_admin_client_link_proof_revoke(_proof_id uuid,_confirm boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='pg_catalog' AS $f$
DECLARE a uuid:=eut_moderation.assert_client_link_admin();
  p eut_moderation.admin_client_link_proofs%ROWTYPE;
BEGIN
  IF _confirm IS DISTINCT FROM true OR _proof_id IS NULL
    THEN RAISE EXCEPTION 'Confirme a revogação' USING ERRCODE='22023'; END IF;
  PERFORM pg_advisory_xact_lock(61866201747156::bigint);
  SELECT * INTO p FROM eut_moderation.admin_client_link_proofs WHERE id=_proof_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Prova não localizada' USING ERRCODE='P0002'; END IF;
  IF p.state='revoked' THEN RETURN jsonb_build_object('proof_id',p.id,'state','revoked','linked',false); END IF;
  IF p.state NOT IN ('pending','accepted') THEN RAISE EXCEPTION 'Prova sem ação disponível' USING ERRCODE='22023'; END IF;
  UPDATE eut_moderation.admin_client_link_proofs SET state='revoked',token_digest=NULL,revoked_at=clock_timestamp(),revoked_by=a
    WHERE id=p.id;
  INSERT INTO public.eut_admin_management_log(actor_id,target_type,target_key,action,reason,before_state,after_state)
    VALUES(a,'client_record','client-record:'||p.record_id::text,'link_proof_revoked','Revogação explícita da prova',
      jsonb_build_object('proof_id',p.id,'state',p.state),jsonb_build_object('proof_id',p.id,'state','revoked'));
  RETURN jsonb_build_object('proof_id',p.id,'state','revoked','linked',false);
END $f$;
REVOKE ALL ON FUNCTION public.eut_admin_client_link_proof_revoke(uuid,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.eut_admin_client_link_proof_revoke(uuid,boolean) TO authenticated;
COMMIT;
