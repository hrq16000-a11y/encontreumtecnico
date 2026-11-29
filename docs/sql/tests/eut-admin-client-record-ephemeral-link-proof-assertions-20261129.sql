-- A1.5 executable synthetic proof contract, real PostgreSQL roles and transactions.
DO $guard$
BEGIN
  IF current_database()<>'eut_fixture' OR current_user<>'eut_fixture'
    OR has_table_privilege('authenticated','eut_moderation.admin_client_link_proofs','SELECT')
    OR has_table_privilege('authenticated','eut_moderation.admin_client_link_proofs','INSERT')
    OR has_table_privilege('anon','eut_moderation.admin_client_link_proofs','SELECT')
    OR NOT EXISTS(SELECT 1 FROM pg_class WHERE oid='eut_moderation.admin_client_link_proofs'::regclass AND relrowsecurity)
    OR has_function_privilege('anon','public.eut_admin_client_link_proof_issue(uuid,bigint,uuid,text,boolean)','EXECUTE')
    OR has_function_privilege('anon','public.eut_client_link_proof_accept(uuid,text,boolean)','EXECUTE')
    OR has_function_privilege('anon','public.eut_admin_client_link_proof_get(uuid)','EXECUTE')
    OR has_function_privilege('anon','public.eut_admin_client_link_proof_revoke(uuid,boolean)','EXECUTE')
    OR has_function_privilege('authenticated','eut_moderation.client_link_candidate_eligible(uuid)','EXECUTE')
  THEN RAISE EXCEPTION 'A1.5 fixture/ACL/RLS guard failed'; END IF;
END $guard$;

DO $f$
DECLARE
  admin uuid:='00000000-0000-4000-8000-000000000001';
  target uuid:='00000000-0000-4000-8000-000000000002';
  other uuid:='00000000-0000-4000-8000-000000000011';
  ad_session uuid:='10000000-0000-4000-8000-000000000001';
  target_session uuid:='10000000-0000-4000-8000-000000000002';
  other_session uuid:='10000000-0000-4000-8000-000000000011';
  expired_session uuid:='10000000-0000-4000-8000-000000000003';
  record1 uuid; record2 uuid; record3 uuid; pid uuid; pid2 uuid; pid3 uuid; secret text; secret2 text; secret3 text;
  bad uuid; res jsonb; projection_before jsonb; row_before jsonb;
  auth_before bigint:=(SELECT count(*) FROM auth.users);
  roles_before jsonb:=(SELECT jsonb_agg(to_jsonb(x) ORDER BY x.user_id,x.role) FROM public.user_roles x);
  fields jsonb:='{"name":"Cliente prova sintética","cityId":null,"email":{"kind":"keep"},"phone":{"kind":"keep"}}';
BEGIN
  EXECUTE 'SET LOCAL ROLE authenticated';
  IF current_user<>'authenticated' THEN RAISE EXCEPTION 'Fixture role not authenticated'; END IF;
  PERFORM set_config('request.jwt.claim.sub',admin::text,true);
  PERFORM set_config('request.jwt.claims','{}',true);
  record1:=(public.eut_admin_client_record_command(gen_random_uuid(),'create',NULL,NULL,fields,'Cadastro sintético de prova')->>'record_id')::uuid;
  record2:=(public.eut_admin_client_record_command(gen_random_uuid(),'create',NULL,NULL,fields,'Cadastro sintético de prova')->>'record_id')::uuid;
  record3:=(public.eut_admin_client_record_command(gen_random_uuid(),'create',NULL,NULL,fields,'Cadastro sintético de prova')->>'record_id')::uuid;
  BEGIN
    PERFORM public.eut_admin_client_link_proof_issue(record1,1,target,'verified_existing_channel',true);
    RAISE EXCEPTION 'Admin without live session was accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  PERFORM set_config('request.jwt.claims',jsonb_build_object('session_id',target_session)::text,true);
  BEGIN
    PERFORM public.eut_admin_client_link_proof_issue(record1,1,target,'verified_existing_channel',true);
    RAISE EXCEPTION 'Admin with another session was accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  PERFORM set_config('request.jwt.claims',jsonb_build_object('session_id',ad_session)::text,true);
  BEGIN
    PERFORM public.eut_admin_client_link_proof_issue(record1,1,target,'verified_existing_channel',false);
    RAISE EXCEPTION 'Missing independent attestation accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN
    PERFORM public.eut_admin_client_link_proof_issue(record1,2,target,'verified_existing_channel',true);
    RAISE EXCEPTION 'Stale revision accepted';
  EXCEPTION WHEN serialization_failure THEN NULL; END;
  FOREACH bad IN ARRAY ARRAY[
      '00000000-0000-4000-8000-000000000003'::uuid,
      '00000000-0000-4000-8000-000000000005'::uuid,
      '00000000-0000-4000-8000-000000000006'::uuid,
      '00000000-0000-4000-8000-000000000012'::uuid,
      '00000000-0000-4000-8000-000000000013'::uuid,
      '00000000-0000-4000-8000-000000000014'::uuid] LOOP
    BEGIN
      PERFORM public.eut_admin_client_link_proof_issue(record1,1,bad,'verified_existing_channel',true);
      RAISE EXCEPTION 'Ineligible candidate accepted';
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  END LOOP;

  projection_before:=public.eut_admin_users_unified_360('client-record:'||record1::text,'todos','cliente',10,NULL,NULL);
  row_before:=public.eut_admin_client_record_get(record1);
  res:=public.eut_admin_client_link_proof_issue(record1,1,target,'verified_existing_channel',true);
  pid:=(res->>'proof_id')::uuid; secret:=res->>'secret';
  IF pid IS NULL OR secret IS NULL OR secret !~ '^[0-9a-f]{64}$'
    OR res->>'linked'<>'false' OR res->>'state'<>'pending' THEN RAISE EXCEPTION 'Issue receipt mismatch'; END IF;
  res:=public.eut_admin_client_link_proof_get(pid);
  IF res ? 'secret' OR res ? 'token_digest' OR res->>'ready_for_review'<>'false'
    OR res->>'account_id'<>target::text OR res->>'record_id'<>record1::text
  THEN RAISE EXCEPTION 'Admin read proof leaks secret or wrong identity'; END IF;
  BEGIN
    PERFORM public.eut_admin_client_link_proof_issue(record2,1,target,'verified_existing_channel',true);
    RAISE EXCEPTION 'Duplicate account proof';
  EXCEPTION WHEN unique_violation THEN NULL; END;
  BEGIN
    PERFORM public.eut_admin_client_link_proof_issue(record1,1,other,'verified_existing_channel',true);
    RAISE EXCEPTION 'Duplicate record proof';
  EXCEPTION WHEN unique_violation THEN NULL; END;

  -- Correct token cannot authorize another account, client cannot issue/read/revoke.
  PERFORM set_config('request.jwt.claim.sub',other::text,true);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('session_id',other_session)::text,true);
  BEGIN PERFORM public.eut_client_link_proof_accept(pid,secret,true);
    RAISE EXCEPTION 'Other account accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.eut_admin_client_link_proof_get(pid);
    RAISE EXCEPTION 'Non-admin read'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.eut_admin_client_link_proof_revoke(pid,true);
    RAISE EXCEPTION 'Non-admin revoke'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.eut_admin_client_link_proof_issue(record2,1,target,'verified_existing_channel',true);
    RAISE EXCEPTION 'Non-admin issue'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  PERFORM set_config('request.jwt.claim.sub',target::text,true);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('session_id',expired_session)::text,true);
  BEGIN PERFORM public.eut_client_link_proof_accept(pid,secret,true);
    RAISE EXCEPTION 'Expired session accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  PERFORM set_config('request.jwt.claims',jsonb_build_object('session_id','not-a-uuid')::text,true);
  BEGIN PERFORM public.eut_client_link_proof_accept(pid,secret,true);
    RAISE EXCEPTION 'Malformed session accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  PERFORM set_config('request.jwt.claims',jsonb_build_object('session_id',target_session)::text,true);
  BEGIN PERFORM public.eut_client_link_proof_accept(pid,repeat('0',64),true);
    RAISE EXCEPTION 'Wrong secret accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.eut_client_link_proof_accept(pid,secret,false);
    RAISE EXCEPTION 'Consent not explicit'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  res:=public.eut_client_link_proof_accept(pid,secret,true);
  IF res IS DISTINCT FROM '{"accepted":true,"linked":false}'::jsonb
  THEN RAISE EXCEPTION 'Claimant receipt reveals identity or claims a link'; END IF;
  BEGIN PERFORM public.eut_client_link_proof_accept(pid,secret,true);
    RAISE EXCEPTION 'One-time proof reused'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;

  PERFORM set_config('request.jwt.claim.sub',admin::text,true);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('session_id',ad_session)::text,true);
  res:=public.eut_admin_client_link_proof_get(pid);
  IF res->>'ready_for_review'<>'true' OR res->>'state'<>'accepted' OR res->>'linked'<>'false'
    OR res ? 'secret' OR res ? 'token_digest'
    OR row_before IS DISTINCT FROM public.eut_admin_client_record_get(record1)
    OR projection_before IS DISTINCT FROM public.eut_admin_users_unified_360('client-record:'||record1::text,'todos','cliente',10,NULL,NULL)
  THEN RAISE EXCEPTION 'Proof unexpectedly changed record or unified listing'; END IF;
  PERFORM public.eut_admin_client_record_command(gen_random_uuid(),'update',record1,1,fields||'{"name":"Cliente sintético revisado"}','Correção sintética revisionada');
  IF public.eut_admin_client_link_proof_get(pid)->>'ready_for_review'<>'false'
  THEN RAISE EXCEPTION 'Proof remained ready after revision'; END IF;
  res:=public.eut_admin_client_link_proof_revoke(pid,true);
  IF res->>'state'<>'revoked' OR public.eut_admin_client_link_proof_revoke(pid,true) IS DISTINCT FROM res
  THEN RAISE EXCEPTION 'Revoke not stable'; END IF;
  res:=public.eut_admin_client_link_proof_issue(record1,2,target,'verified_in_person',true);
  pid2:=(res->>'proof_id')::uuid; secret2:=res->>'secret';

  -- Expired token; only the fixture owner moves time (never the RPC).
  EXECUTE 'RESET ROLE';
  UPDATE eut_moderation.admin_client_link_proofs SET issued_at=clock_timestamp()-interval '41 minutes',
    expires_at=clock_timestamp()-interval '22 minutes' WHERE id=pid2;
  EXECUTE 'SET LOCAL ROLE authenticated';
  PERFORM set_config('request.jwt.claim.sub',target::text,true);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('session_id',target_session)::text,true);
  BEGIN PERFORM public.eut_client_link_proof_accept(pid2,secret2,true);
    RAISE EXCEPTION 'Expired proof accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  PERFORM set_config('request.jwt.claim.sub',admin::text,true);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('session_id',ad_session)::text,true);
  IF public.eut_admin_client_link_proof_get(pid2)->>'state'<>'expired'
  THEN RAISE EXCEPTION 'Expiry not reflected'; END IF;
  res:=public.eut_admin_client_link_proof_issue(record2,1,target,'verified_existing_channel',true);
  pid3:=(res->>'proof_id')::uuid; secret3:=res->>'secret';
  EXECUTE 'RESET ROLE';
  INSERT INTO eut_moderation.blocked_accounts VALUES(target,'Synthetic proof restriction');
  EXECUTE 'SET LOCAL ROLE authenticated';
  PERFORM set_config('request.jwt.claim.sub',target::text,true);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('session_id',target_session)::text,true);
  BEGIN PERFORM public.eut_client_link_proof_accept(pid3,secret3,true);
    RAISE EXCEPTION 'Blocked account accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  EXECUTE 'RESET ROLE';
  DELETE FROM eut_moderation.blocked_accounts WHERE user_id=target;
  EXECUTE 'SET LOCAL ROLE authenticated';
  PERFORM set_config('request.jwt.claim.sub',admin::text,true);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('session_id',ad_session)::text,true);
  PERFORM public.eut_admin_client_record_command(gen_random_uuid(),'archive',record2,1,NULL,'Arquivo sintético');
  PERFORM set_config('request.jwt.claim.sub',target::text,true);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('session_id',target_session)::text,true);
  BEGIN PERFORM public.eut_client_link_proof_accept(pid3,secret3,true);
    RAISE EXCEPTION 'Archived record accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  PERFORM set_config('request.jwt.claim.sub',admin::text,true);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('session_id',ad_session)::text,true);
  PERFORM public.eut_admin_client_link_proof_revoke(pid3,true);
  res:=public.eut_admin_client_link_proof_issue(record3,1,other,'verified_in_person',true);
  pid3:=(res->>'proof_id')::uuid; secret3:=res->>'secret';
  EXECUTE 'RESET ROLE';
  -- A signed token referencing a removed session cannot accept.
  DELETE FROM auth.sessions WHERE id=other_session;
  EXECUTE 'SET LOCAL ROLE authenticated';
  PERFORM set_config('request.jwt.claim.sub',other::text,true);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('session_id',other_session)::text,true);
  BEGIN PERFORM public.eut_client_link_proof_accept(pid3,secret3,true);
    RAISE EXCEPTION 'Revoked session accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;

  EXECUTE 'RESET ROLE';
  IF (SELECT count(*) FROM auth.users)<>auth_before
    OR (SELECT jsonb_agg(to_jsonb(x) ORDER BY x.user_id,x.role) FROM public.user_roles x) IS DISTINCT FROM roles_before
    OR EXISTS(SELECT 1 FROM eut_moderation.admin_client_link_proofs WHERE state<>'pending' AND token_digest IS NOT NULL)
    OR NOT EXISTS(SELECT 1 FROM eut_moderation.admin_client_link_proofs WHERE id=pid2 AND state='expired')
    OR EXISTS(SELECT 1 FROM public.eut_admin_management_log WHERE action LIKE 'link_proof_%'
      AND (before_state::text||after_state::text||reason) ~ '(secret|token_digest|[0-9a-f]{64})')
    OR (SELECT count(*) FROM public.eut_admin_management_log WHERE action='link_proof_accepted')<>1
    OR (SELECT count(*) FROM public.eut_admin_management_log WHERE action='link_proof_issued')<>4
    OR (SELECT count(*) FROM public.eut_admin_management_log WHERE action='link_proof_revoked')<>2
    OR NOT EXISTS(SELECT 1 FROM public.eut_admin_management_log WHERE action='link_proof_accepted' AND actor_id=target)
  THEN RAISE EXCEPTION 'Proof state/audit/role invariant failed'; END IF;
  RAISE NOTICE 'PASS: proof requires verified live sessions, explicit two-sided consent, exact revision and single-use secret; no link/role mutation';
END $f$;
