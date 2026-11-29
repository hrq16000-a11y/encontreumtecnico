-- Disposable synthetic integration assertions, no production data.
DO $f$
BEGIN
  IF current_database()<>'eut_fixture' OR current_user<>'eut_fixture'
  THEN RAISE EXCEPTION 'Fixture database guard rejected execution'; END IF;
  IF EXISTS (
    SELECT 1 FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='eut_moderation' AND c.relname IN ('admin_client_records','admin_client_record_commands') AND NOT c.relrowsecurity
  ) OR has_table_privilege('authenticated','eut_moderation.admin_client_records','SELECT')
    OR has_table_privilege('authenticated','eut_moderation.admin_client_records','INSERT')
    OR has_table_privilege('authenticated','eut_moderation.admin_client_record_commands','SELECT')
    OR has_function_privilege('anon','public.eut_admin_client_record_get(uuid)','EXECUTE')
    OR has_function_privilege('anon','public.eut_admin_client_record_command(uuid,text,uuid,bigint,jsonb,text)','EXECUTE')
  THEN RAISE EXCEPTION 'RLS/ACL regression'; END IF;
END $f$;

-- Every denied actor must fail at the same server-side guard, not merely
-- because the frontend hides an action.
SET ROLE authenticated;
DO $f$
DECLARE actor text;
BEGIN
  FOREACH actor IN ARRAY ARRAY['', '00000000-0000-4000-8000-000000000002',
    '00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000005',
    '00000000-0000-4000-8000-000000000006','00000000-0000-4000-8000-000000000007',
    '00000000-0000-4000-8000-000000000008'] LOOP
    PERFORM set_config('request.jwt.claim.sub',actor,true);
    BEGIN
      PERFORM public.eut_admin_client_record_command(gen_random_uuid(),'create',NULL,NULL,
        '{"name":"Cliente sintético","cityId":null,"email":{"kind":"keep"},"phone":{"kind":"keep"}}','Cadastro administrativo');
      RAISE EXCEPTION 'Denied actor was allowed to write';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
      PERFORM public.eut_admin_client_record_get('00000000-0000-4000-8000-000000000099');
      RAISE EXCEPTION 'Denied actor was allowed to read';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
  END LOOP;
END $f$;

SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
DO $f$
DECLARE
  draft jsonb:='{"name":"Cliente sintético","cityId":null,"email":{"kind":"keep"},"phone":{"kind":"keep"}}';
  fields jsonb:='{"name":"Cliente sintético revisado","cityId":4106902,"email":{"kind":"replace","value":"  Fixture-contact@example.invalid "},"phone":{"kind":"replace","value":"(41) 99989-0101"}}';
  request_id uuid:='10000000-0000-4000-8000-000000000101';
  res jsonb; readback jsonb; id uuid; other uuid; val text;
BEGIN
  res:=public.eut_admin_client_record_command(request_id,'create',NULL,NULL,draft,'Cadastro administrativo');
  id:=(res->>'record_id')::uuid;
  IF id IS NULL OR res->>'revision'<>'1' OR res->>'admin_active'<>'true'
    OR res->>'created'<>'true' OR res->>'idempotent'<>'false' THEN RAISE EXCEPTION 'Create contract'; END IF;
  readback:=public.eut_admin_client_record_get(id);
  IF readback->>'record_key'<>'client-record:'||id::text OR readback->>'role'<>'cliente'
    OR readback->>'origin'<>'manual' OR readback->'auth_user_id'<>'null'::jsonb
    OR readback->'phone'<>'null'::jsonb OR readback->'email'<>'null'::jsonb OR readback->'city_ibge_id'<>'null'::jsonb
    THEN RAISE EXCEPTION 'Create/exact read without Auth or contacts'; END IF;
  res:=public.eut_admin_client_record_command(request_id,'create',NULL,NULL,draft,'Cadastro administrativo');
  IF res->>'idempotent'<>'true' OR (res->>'record_id')::uuid<>id THEN RAISE EXCEPTION 'Replay diverged'; END IF;
  BEGIN
    PERFORM public.eut_admin_client_record_command(request_id,'create',NULL,NULL,draft||'{"name":"Outro cliente"}','Cadastro administrativo');
    RAISE EXCEPTION 'Divergent replay accepted';
  EXCEPTION WHEN unique_violation THEN NULL; END;

  -- Homonyms are valid separate identities, not silently merged.
  res:=public.eut_admin_client_record_command(gen_random_uuid(),'create',NULL,NULL,draft,'Cadastro administrativo');
  other:=(res->>'record_id')::uuid;
  IF other=id THEN RAISE EXCEPTION 'Homonym merged'; END IF;

  -- The server validates even when the browser is bypassed.
  BEGIN PERFORM public.eut_admin_client_record_command(gen_random_uuid(),'create',NULL,NULL,draft||'{"role":"admin"}','Cadastro administrativo');
    RAISE EXCEPTION 'Unexpected privileged field accepted'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.eut_admin_client_record_command(gen_random_uuid(),'create',NULL,NULL,draft||'{"cityId":41}','Cadastro administrativo');
    RAISE EXCEPTION 'Inferred city accepted'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.eut_admin_client_record_command(gen_random_uuid(),'create',NULL,NULL,draft||'{"cityId":1.5}','Cadastro administrativo');
    RAISE EXCEPTION 'Non-integral city accepted'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.eut_admin_client_record_command(gen_random_uuid(),'create',NULL,NULL,draft||'{"phone":{"kind":"remove"}}','Cadastro administrativo');
    RAISE EXCEPTION 'Invalid removal accepted'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.eut_admin_client_record_command(gen_random_uuid(),'create',NULL,NULL,draft,'Contato fixture@example.invalid');
    RAISE EXCEPTION 'Private contact in audit reason accepted'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.eut_admin_client_record_command(gen_random_uuid(),'create',NULL,NULL,draft||'{"name":"fixture@example.invalid"}','Cadastro administrativo');
    RAISE EXCEPTION 'Contact in name accepted'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.eut_admin_client_record_command(gen_random_uuid(),'create',NULL,NULL,draft||'{"email":{"kind":"replace"}}','Cadastro administrativo');
    RAISE EXCEPTION 'Missing value accepted'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.eut_admin_client_record_command(gen_random_uuid(),'create',NULL,NULL,draft||'{"phone":{"kind":"replace","value":"abc41"}}','Cadastro administrativo');
    RAISE EXCEPTION 'Malformed phone accepted'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.eut_admin_client_record_command(gen_random_uuid(),'create',NULL,NULL,draft||'{"phone":{"kind":"replace","value":"(41) 99989-0002"}}','Cadastro administrativo');
    RAISE EXCEPTION 'Blocked phone accepted'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;

  FOREACH val IN ARRAY ARRAY['existing-client@example.invalid','professional@example.invalid','legacy-account@example.invalid','legacy-profile@example.invalid'] LOOP
    BEGIN PERFORM public.eut_admin_client_record_command(gen_random_uuid(),'create',NULL,NULL,
      draft||jsonb_build_object('email',jsonb_build_object('kind','replace','value',val)),'Cadastro administrativo');
      RAISE EXCEPTION 'Cross-source email conflict accepted'; EXCEPTION WHEN unique_violation THEN NULL; END;
  END LOOP;
  FOREACH val IN ARRAY ARRAY['+5541999890001','+5541999890003','+5541999890004','+5541999890005','+5541999990001'] LOOP
    BEGIN PERFORM public.eut_admin_client_record_command(gen_random_uuid(),'create',NULL,NULL,
      draft||jsonb_build_object('phone',jsonb_build_object('kind','replace','value',val)),'Cadastro administrativo');
      RAISE EXCEPTION 'Cross-source phone conflict accepted'; EXCEPTION WHEN unique_violation THEN NULL; END;
  END LOOP;

  res:=public.eut_admin_client_record_command(gen_random_uuid(),'update',id,1,fields,'Correção administrativa');
  readback:=public.eut_admin_client_record_get(id);
  IF res->>'revision'<>'2' OR readback->>'name'<>'Cliente sintético revisado'
    OR readback->>'email'<>'fixture-contact@example.invalid' OR readback->>'phone'<>'+5541999890101'
    OR readback->>'city'<>'Curitiba' OR readback->>'uf'<>'PR' THEN RAISE EXCEPTION 'Persisted fields / exact reread'; END IF;
  BEGIN PERFORM public.eut_admin_client_record_command(gen_random_uuid(),'update',id,1,draft,'Correção administrativa');
    RAISE EXCEPTION 'Stale revision accepted'; EXCEPTION WHEN serialization_failure THEN NULL; END;
  BEGIN PERFORM public.eut_admin_client_record_command(gen_random_uuid(),'update',other,1,fields,'Correção administrativa');
    RAISE EXCEPTION 'Manual duplicate accepted'; EXCEPTION WHEN unique_violation THEN NULL; END;

  res:=public.eut_admin_client_record_command(gen_random_uuid(),'suspend',id,2,NULL,'Suspensão administrativa');
  IF res->>'admin_active'<>'false' OR res->>'revision'<>'3' THEN RAISE EXCEPTION 'Suspend contract'; END IF;
  res:=public.eut_admin_client_record_command(gen_random_uuid(),'archive',id,3,NULL,'Arquivo administrativo');
  IF res->>'archived'<>'true' OR res->>'revision'<>'4' THEN RAISE EXCEPTION 'Archive contract'; END IF;
  BEGIN PERFORM public.eut_admin_client_record_command(gen_random_uuid(),'update',id,4,draft,'Correção administrativa');
    RAISE EXCEPTION 'Archived edit accepted'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.eut_admin_client_record_command(gen_random_uuid(),'create',NULL,NULL,fields,'Cadastro administrativo');
    RAISE EXCEPTION 'Archived contact reused'; EXCEPTION WHEN unique_violation THEN NULL; END;
  res:=public.eut_admin_client_record_command(gen_random_uuid(),'restore',id,4,NULL,'Restauro administrativo');
  IF res->>'archived'<>'false' OR res->>'admin_active'<>'false' OR res->>'revision'<>'5'
    THEN RAISE EXCEPTION 'Restore lost previous suspended state'; END IF;
  res:=public.eut_admin_client_record_command(gen_random_uuid(),'reactivate',id,5,NULL,'Reativação administrativa');
  IF res->>'admin_active'<>'true' OR res->>'revision'<>'6' THEN RAISE EXCEPTION 'Reactivate contract'; END IF;
  res:=public.eut_admin_client_record_command(gen_random_uuid(),'archive',id,6,NULL,'Arquivo administrativo');
  IF res->>'revision'<>'7' THEN RAISE EXCEPTION 'Second archive'; END IF;
  PERFORM set_config('eut.fixture_client_id',id::text,false);
  PERFORM set_config('eut.fixture_other_id',other::text,false);
END $f$;
RESET ROLE;

-- A restriction introduced AFTER archival must block reactivation and
-- contact replacement, but not prevent restoration to a suspended state.
INSERT INTO eut_moderation.blocked_phones VALUES('5541999890101','Fixture restriction after archive');
SET ROLE authenticated;
DO $f$
DECLARE id uuid:=current_setting('eut.fixture_client_id')::uuid; res jsonb;
BEGIN
  res:=public.eut_admin_client_record_command(gen_random_uuid(),'restore',id,7,NULL,'Restauro administrativo');
  IF res->>'revision'<>'8' OR res->>'archived'<>'false' OR res->>'admin_active'<>'false'
  THEN RAISE EXCEPTION 'Restricted restore reactivated record'; END IF;
  BEGIN PERFORM public.eut_admin_client_record_command(gen_random_uuid(),'reactivate',id,8,NULL,'Reativação administrativa');
    RAISE EXCEPTION 'Restricted reactivation accepted'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.eut_admin_client_record_command(gen_random_uuid(),'update',id,8,
    '{"name":"Cliente sintético","cityId":4106902,"email":{"kind":"keep"},"phone":{"kind":"remove"}}','Correção administrativa');
    RAISE EXCEPTION 'Restricted phone removal accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.eut_admin_client_record_command(gen_random_uuid(),'update',id,8,
    '{"name":"Cliente sintético","cityId":4106902,"email":{"kind":"remove"},"phone":{"kind":"keep"}}','Correção administrativa');
    RAISE EXCEPTION 'Restricted email removal accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  res:=public.eut_admin_client_record_command(gen_random_uuid(),'update',id,8,
    '{"name":"Cliente sintético corrigido","cityId":4106902,"email":{"kind":"keep"},"phone":{"kind":"keep"}}','Correção administrativa');
  IF res->>'revision'<>'9' OR public.eut_admin_client_record_get(id)->>'contact_restricted'<>'true'
  THEN RAISE EXCEPTION 'Restricted non-contact edit'; END IF;
END $f$;
RESET ROLE;

-- Cross-actor replay stays rejected even for another authorized admin.
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000009',false);
DO $f$
BEGIN
  BEGIN PERFORM public.eut_admin_client_record_command('10000000-0000-4000-8000-000000000101','create',NULL,NULL,
    '{"name":"Cliente sintético","cityId":null,"email":{"kind":"keep"},"phone":{"kind":"keep"}}','Cadastro administrativo');
    RAISE EXCEPTION 'Cross-actor replay accepted'; EXCEPTION WHEN unique_violation THEN NULL; END;
END $f$;
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);

-- Force an audit failure and prove row + command ledger roll back together.
CREATE FUNCTION public.fixture_client_audit_fail() RETURNS trigger LANGUAGE plpgsql AS $f$
BEGIN
  IF NEW.reason='Forçar falha atômica da auditoria' THEN RAISE EXCEPTION 'Fixture audit failure' USING ERRCODE='P0001'; END IF;
  RETURN NEW;
END $f$;
CREATE TRIGGER fixture_client_audit_fail BEFORE INSERT ON public.eut_admin_management_log
FOR EACH ROW EXECUTE FUNCTION public.fixture_client_audit_fail();
SET ROLE authenticated;
DO $f$
DECLARE id uuid:=current_setting('eut.fixture_client_id')::uuid;
BEGIN
  BEGIN
    PERFORM public.eut_admin_client_record_command('10000000-0000-4000-8000-000000000102','update',id,9,
      '{"name":"Alteração revertida","cityId":null,"email":{"kind":"keep"},"phone":{"kind":"keep"}}','Forçar falha atômica da auditoria');
    RAISE EXCEPTION 'Expected atomic failure' USING ERRCODE='22023';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM<>'Fixture audit failure' THEN RAISE; END IF;
  END;
  IF public.eut_admin_client_record_get(id)->>'revision'<>'9' OR
    public.eut_admin_client_record_get(id)->>'name'<>'Cliente sintético corrigido'
    THEN RAISE EXCEPTION 'Audit failure left persisted changes'; END IF;
END $f$;
RESET ROLE;
DROP TRIGGER fixture_client_audit_fail ON public.eut_admin_management_log;

DO $f$
BEGIN
  IF (SELECT count(*) FROM auth.users)<>9 OR (SELECT count(*) FROM public.user_roles)<>9
    OR (SELECT count(*) FROM eut_moderation.admin_client_records)<>2
    OR (SELECT count(*) FROM eut_moderation.admin_client_record_commands)<>10
    OR (SELECT count(*) FROM public.eut_admin_management_log WHERE target_type='client_record')<>10
    OR EXISTS (SELECT 1 FROM eut_moderation.admin_client_record_commands WHERE request_id='10000000-0000-4000-8000-000000000102')
    OR EXISTS (SELECT 1 FROM public.eut_admin_management_log WHERE target_type='client_record' AND
      (before_state::text||after_state::text) ~* '(fixture-contact|999890101|cliente sintético|example[.]invalid)')
  THEN RAISE EXCEPTION 'Atomicity, no Auth side effects or audit data minimization failed'; END IF;
  RAISE NOTICE 'PASS: A1.2 roles, identity, CRUD, revision, replay, restrictions, collision, transactional audit';
END $f$;
