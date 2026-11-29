-- A1.6 integration on the same disposable PostgreSQL database.
DO $guard$
BEGIN
  IF current_database()<>'eut_fixture' OR current_user<>'eut_fixture'
    OR has_table_privilege('authenticated','eut_moderation.admin_client_record_links','SELECT')
    OR has_table_privilege('authenticated','eut_moderation.admin_client_record_links','INSERT')
    OR has_function_privilege('anon','public.eut_admin_client_link_finalize(uuid,uuid,uuid,bigint,uuid,boolean)','EXECUTE')
    OR has_function_privilege('anon','public.eut_admin_client_link_proof_find(uuid,uuid)','EXECUTE')
    OR has_function_privilege('authenticated','eut_moderation.client_record_link_projection(uuid)','EXECUTE')
    OR NOT EXISTS(SELECT 1 FROM pg_class WHERE oid='eut_moderation.admin_client_record_links'::regclass AND relrowsecurity)
  THEN RAISE EXCEPTION 'A1.6 fixture/RLS/ACL invalid'; END IF;
END $guard$;
INSERT INTO auth.users(id,email,email_confirmed_at,is_anonymous) VALUES
 ('00000000-0000-4000-8000-000000000021','fixture-a16-client@example.invalid',now(),false),
 ('00000000-0000-4000-8000-000000000022','fixture-a16-second@example.invalid',now(),false);
INSERT INTO public.user_roles VALUES
 ('00000000-0000-4000-8000-000000000021','cliente'),
 ('00000000-0000-4000-8000-000000000022','cliente');
INSERT INTO auth.sessions(id,user_id,not_after) VALUES
 ('10000000-0000-4000-8000-000000000021','00000000-0000-4000-8000-000000000021',now()+interval '1 day'),
 ('10000000-0000-4000-8000-000000000022','00000000-0000-4000-8000-000000000022',now()+interval '1 day');
INSERT INTO public.profiles VALUES('00000000-0000-4000-8000-000000000021','Conta sintética A16',now());

DO $f$
DECLARE
 admin uuid:='00000000-0000-4000-8000-000000000001';
 a uuid:='00000000-0000-4000-8000-000000000021';
 b uuid:='00000000-0000-4000-8000-000000000022';
 sa uuid:='10000000-0000-4000-8000-000000000021';
 sb uuid:='10000000-0000-4000-8000-000000000022';
 sad uuid:='10000000-0000-4000-8000-000000000001';
 req uuid:=gen_random_uuid();
 ra uuid; rb uuid; pa uuid; pb uuid; secret text; secret_b text;
 before_rows jsonb; after_rows jsonb; before_others jsonb; after_others jsonb; account_before jsonb; got jsonb; receipt jsonb; readback jsonb;
 ac_key text:='account:'||a::text; record_key_a text;
 roles_before jsonb:=(SELECT jsonb_agg(to_jsonb(x) ORDER BY x.user_id,x.role) FROM public.user_roles x);
 auth_before jsonb:=(SELECT jsonb_agg(to_jsonb(x) ORDER BY x.id) FROM auth.users x);
 fields jsonb:='{"name":"Ficha A16 sintética","cityId":4106902,"email":{"kind":"replace","value":"fixture-a16-manual@example.invalid"},"phone":{"kind":"replace","value":"+5541999890616"}}';
 fields_b jsonb:='{"name":"Ficha A16 segunda","cityId":null,"email":{"kind":"keep"},"phone":{"kind":"keep"}}';
BEGIN
 EXECUTE 'SET LOCAL ROLE authenticated';
 PERFORM set_config('request.jwt.claim.sub',admin::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('session_id',sad)::text,true);
 ra:=(public.eut_admin_client_record_command(gen_random_uuid(),'create',NULL,NULL,fields,'Cadastro sintético vínculo')->>'record_id')::uuid;
 rb:=(public.eut_admin_client_record_command(gen_random_uuid(),'create',NULL,NULL,fields_b,'Cadastro sintético vínculo')->>'record_id')::uuid;
 record_key_a:='client-record:'||ra::text;
 before_rows:=public.eut_admin_users_unified_360('','todos','todos',100,NULL,NULL);
 account_before:=public.eut_admin_users_unified_360(ac_key,'todos','cliente',10,NULL,NULL)->'items'->0;
 got:=public.eut_admin_client_link_proof_issue(ra,1,a,'verified_existing_channel',true);
 pa:=(got->>'proof_id')::uuid; secret:=got->>'secret';
 got:=public.eut_admin_client_link_proof_find(ra,a);
 IF got->>'proof_id'<>pa::text OR got ? 'secret' OR got ? 'token_digest' OR got->>'state'<>'pending'
 THEN RAISE EXCEPTION 'Exact lost-response recovery divergence'; END IF;
 BEGIN PERFORM public.eut_admin_client_link_proof_find(ra,b);
   RAISE EXCEPTION 'Wrong pair discovered proof'; EXCEPTION WHEN no_data_found THEN NULL; END;
 BEGIN PERFORM public.eut_admin_client_link_finalize(req,pa,ra,1,a,true);
   RAISE EXCEPTION 'Pending proof consumed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM set_config('request.jwt.claim.sub',a::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('session_id',sa)::text,true);
 PERFORM public.eut_client_link_proof_accept(pa,secret,true);
 BEGIN PERFORM public.eut_admin_client_link_finalize(req,pa,ra,1,a,true);
   RAISE EXCEPTION 'Non-admin finalized'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM public.eut_admin_client_link_proof_find(ra,a);
   RAISE EXCEPTION 'Non-admin recovered proof'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM set_config('request.jwt.claim.sub',admin::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('session_id',sad)::text,true);
 BEGIN PERFORM public.eut_admin_client_link_finalize(req,pa,ra,1,b,true);
   RAISE EXCEPTION 'Wrong account linked'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM public.eut_admin_client_link_finalize(req,pa,ra,2,a,true);
   RAISE EXCEPTION 'Wrong revision linked'; EXCEPTION WHEN serialization_failure THEN NULL; END;
 BEGIN PERFORM public.eut_admin_client_link_finalize(req,pa,ra,1,a,false);
   RAISE EXCEPTION 'Unconfirmed admin link'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;

 receipt:=public.eut_admin_client_link_finalize(req,pa,ra,1,a,true);
 IF receipt->>'linked'<>'true' OR receipt->>'idempotent'<>'false'
   OR receipt->>'revision'<>'2' OR receipt->>'record_id'<>ra::text OR receipt->>'account_id'<>a::text
 THEN RAISE EXCEPTION 'Link receipt divergence'; END IF;
 IF public.eut_admin_client_link_finalize(req,pa,ra,1,a,true) IS DISTINCT FROM receipt||'{"idempotent":true}'::jsonb
 THEN RAISE EXCEPTION 'Exact retry divergence'; END IF;
 BEGIN PERFORM public.eut_admin_client_link_finalize(req,pa,ra,1,b,true);
   RAISE EXCEPTION 'Divergent replay accepted'; EXCEPTION WHEN unique_violation THEN NULL; END;
 BEGIN PERFORM public.eut_admin_client_link_finalize(gen_random_uuid(),pa,ra,2,a,true);
   RAISE EXCEPTION 'Consumed proof reused'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM public.eut_admin_client_link_proof_issue(rb,1,a,'verified_existing_channel',true);
   RAISE EXCEPTION 'Linked account reissued'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM public.eut_admin_client_link_proof_revoke(pa,true);
   RAISE EXCEPTION 'Consumed proof revoked'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;

 got:=public.eut_admin_client_link_proof_find(ra,a);
 IF got->>'state'<>'consumed' OR got->>'linked'<>'true' OR got->>'ready_for_review'<>'false'
   OR got ? 'secret' OR got ? 'accepted_session_id'
 THEN RAISE EXCEPTION 'Proof state after link divergence'; END IF;
 readback:=public.eut_admin_client_record_get(ra);
 IF readback->>'auth_user_id'<>a::text OR readback->>'revision'<>'2' OR readback->>'account_exists'<>'true'
   OR readback->>'account_restricted'<>'false' OR readback->>'name'<>'Ficha A16 sintética'
   OR readback->>'email'<>'fixture-a16-manual@example.invalid' OR readback->>'city'<>'Curitiba'
 THEN RAISE EXCEPTION 'Linked exact readback invalid'; END IF;
 got:=public.eut_admin_users_unified_360(record_key_a,'todos','cliente',10,NULL,NULL);
 IF got->>'total'<>'1' OR got->'items'->0->>'user_key'<>ac_key
   OR got->'items'->0->'linked_client' IS DISTINCT FROM readback
   OR ((got->'items'->0)-'linked_client') IS DISTINCT FROM account_before
 THEN RAISE EXCEPTION 'Manual link not precisely nested or account mutated'; END IF;
 IF public.eut_admin_users_unified_360('Ficha A16 sintética','todos','cliente',10,NULL,NULL)->>'total'<>'1'
   OR public.eut_admin_users_unified_360('fixture-a16-manual@example.invalid','todos','cliente',10,NULL,NULL)->>'total'<>'1'
   OR public.eut_admin_users_unified_360('99989-0616','todos','cliente',10,NULL,NULL)->>'total'<>'1'
 THEN RAISE EXCEPTION 'Linked ficha not searchable'; END IF;
 after_rows:=public.eut_admin_users_unified_360('','todos','todos',100,NULL,NULL);
 IF (after_rows->>'total')::integer<>(before_rows->>'total')::integer-1
   OR after_rows->>'has_more'<>'false' OR before_rows->>'has_more'<>'false'
 THEN RAISE EXCEPTION 'Account/ficha duplicated or unrelated rows lost'; END IF;
 SELECT coalesce(jsonb_agg(x ORDER BY x->>'user_key'),'[]'::jsonb) INTO before_others
   FROM jsonb_array_elements(before_rows->'items') x WHERE x->>'user_key' NOT IN (ac_key,record_key_a);
 SELECT coalesce(jsonb_agg(x ORDER BY x->>'user_key'),'[]'::jsonb) INTO after_others
   FROM jsonb_array_elements(after_rows->'items') x WHERE x->>'user_key'<>ac_key;
 IF before_others IS DISTINCT FROM after_others THEN RAISE EXCEPTION 'Unrelated source changed'; END IF;

 -- Independent ficha and account restrictions; linked editor still works by UUID.
 PERFORM public.eut_admin_client_record_command(gen_random_uuid(),'suspend',ra,2,NULL,'Suspensão sintética');
 got:=public.eut_admin_users_unified_360(record_key_a,'ativo','cliente',10,NULL,NULL)->'items'->0;
 IF got->>'status'<>'ATIVO' OR got->'linked_client'->>'admin_active'<>'false'
 THEN RAISE EXCEPTION 'Ficha suspension changed account state'; END IF;
 PERFORM public.eut_admin_client_record_command(gen_random_uuid(),'archive',ra,3,NULL,'Arquivo sintético');
 EXECUTE 'RESET ROLE';
 INSERT INTO eut_moderation.blocked_accounts VALUES(a,'Synthetic linked account restriction');
 EXECUTE 'SET LOCAL ROLE authenticated';
 PERFORM public.eut_admin_client_record_command(gen_random_uuid(),'restore',ra,4,NULL,'Restauro sintético');
 IF public.eut_admin_client_record_get(ra)->>'account_restricted'<>'true'
   OR public.eut_admin_client_record_get(ra)->>'admin_active'<>'false'
 THEN RAISE EXCEPTION 'Restore bypassed restriction'; END IF;
 BEGIN PERFORM public.eut_admin_client_record_command(gen_random_uuid(),'reactivate',ra,5,NULL,'Reativação sintética');
   RAISE EXCEPTION 'Account restriction bypassed'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 EXECUTE 'RESET ROLE';
 DELETE FROM eut_moderation.blocked_accounts WHERE user_id=a;
 EXECUTE 'SET LOCAL ROLE authenticated';
 PERFORM public.eut_admin_client_record_command(gen_random_uuid(),'reactivate',ra,5,NULL,'Reativação sintética');
 IF public.eut_admin_client_record_get(ra)->>'admin_active'<>'true'
 THEN RAISE EXCEPTION 'Linked CRUD failed'; END IF;

 -- Candidate session revoked after acceptance, then explicit source collision.
 got:=public.eut_admin_client_link_proof_issue(rb,1,b,'verified_in_person',true);
 pb:=(got->>'proof_id')::uuid; secret_b:=got->>'secret';
 PERFORM set_config('request.jwt.claim.sub',b::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('session_id',sb)::text,true);
 PERFORM public.eut_client_link_proof_accept(pb,secret_b,true);
 EXECUTE 'RESET ROLE';
 DELETE FROM auth.sessions WHERE id=sb;
 EXECUTE 'SET LOCAL ROLE authenticated';
 PERFORM set_config('request.jwt.claim.sub',admin::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('session_id',sad)::text,true);
 IF public.eut_admin_client_link_proof_get(pb)->>'ready_for_review'<>'false'
 THEN RAISE EXCEPTION 'Revoked acceptance session still ready'; END IF;
 BEGIN PERFORM public.eut_admin_client_link_finalize(gen_random_uuid(),pb,rb,1,b,true);
   RAISE EXCEPTION 'Revoked acceptance session finalized'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 EXECUTE 'RESET ROLE';
 INSERT INTO auth.sessions(id,user_id,not_after) VALUES(sb,b,now()+interval '1 day');
 UPDATE eut_migration.legacy_accounts SET auth_user_id=b WHERE wp_user_id=5001;
 EXECUTE 'SET LOCAL ROLE authenticated';
 BEGIN PERFORM public.eut_admin_client_link_finalize(gen_random_uuid(),pb,rb,1,b,true);
   RAISE EXCEPTION 'Existing historical identity merged'; EXCEPTION WHEN unique_violation THEN NULL; END;
 EXECUTE 'RESET ROLE';
 UPDATE eut_migration.legacy_accounts SET auth_user_id=NULL WHERE wp_user_id=5001 AND auth_user_id=b;
 IF (SELECT count(*) FROM eut_moderation.admin_client_record_links)<>1
   OR (SELECT count(*) FROM public.eut_admin_management_log WHERE action='link_finalized')<>1
   OR (SELECT jsonb_agg(to_jsonb(x) ORDER BY x.user_id,x.role) FROM public.user_roles x) IS DISTINCT FROM roles_before
   OR (SELECT jsonb_agg(to_jsonb(x) ORDER BY x.id) FROM auth.users x) IS DISTINCT FROM auth_before
   OR EXISTS(SELECT 1 FROM public.eut_admin_management_log WHERE action='link_finalized'
      AND (before_state::text||after_state::text||reason) ~ '(secret|token_digest|example[.]invalid|99989)')
 THEN RAISE EXCEPTION 'Link isolation/audit/role invariants failed'; END IF;
 RAISE NOTICE 'PASS: one exact linked identity, receipt replay/recovery, session and conflict guards, independent account/ficha states and no Auth/role mutation';
END $f$;
