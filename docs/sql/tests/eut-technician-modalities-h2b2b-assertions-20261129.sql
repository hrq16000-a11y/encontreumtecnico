-- Disposable PostgreSQL only; exercise the exact existing audited RPCs under JWT role.
DO $$ BEGIN
 IF current_database()<>'eut_fixture' OR current_user<>'eut_fixture' THEN RAISE EXCEPTION 'Not fixture'; END IF;
 IF has_function_privilege('anon','public.eut_admin_technician_change(uuid,timestamptz,jsonb,text)','EXECUTE')
    OR has_function_privilege('anon','public.eut_admin_technician_record_save(text,text,timestamptz,jsonb,text)','EXECUTE')
    OR has_function_privilege('anon','public.eut_admin_identity_get(text)','EXECUTE')
    OR has_table_privilege('authenticated','eut_moderation.admin_technician_records','UPDATE')
 THEN RAISE EXCEPTION 'Privilege widening'; END IF;
END $$;

SET ROLE authenticated;
SET request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
DO $qa$
DECLARE
 native_id uuid:='10000000-0000-4000-8000-000000000001';
 registry_id uuid:='20000000-0000-4000-8000-000000000001';
 n_base jsonb:='{"base_city_ibge_id":4125506,"coverage_city_ids":[4125506],"radius_km":20,"category_slugs":["computadores"],"service_slugs":["manutencao-pc"],"phone_action":"keep"}';
 r_base jsonb:='{"display_name":"Sintético A","city_ibge_id":4125506,"ddd":null,"region_approx":null,"category_slugs":["computadores"],"service_slugs":["manutencao-pc"],"admin_active":true,"is_demo":false,"phone_action":"keep"}';
 reason text:='Declaração conferida do profissional';
 stamp timestamptz; old_stamp timestamptz; out jsonb; bad jsonb; snapshot jsonb;
BEGIN
 SELECT updated_at INTO stamp FROM public.technicians t WHERE t.id=native_id;
 old_stamp:=stamp;
 out:=public.eut_admin_technician_change(native_id,stamp,n_base||'{"service_modalities":["onsite","remote"]}',reason);
 stamp:=(out->>'updated_at')::timestamptz;
 IF out->'service_modalities' IS DISTINCT FROM '["onsite","remote"]'::jsonb
    OR NOT EXISTS(SELECT 1 FROM public.technicians t WHERE t.id=native_id AND service_modalities=ARRAY['onsite','remote'])
 THEN RAISE EXCEPTION 'Native save/readback failed'; END IF;
 BEGIN
  PERFORM public.eut_admin_technician_change(native_id,old_stamp,n_base||'{"service_modalities":["hybrid"]}',reason);
  RAISE EXCEPTION 'Native stale accepted';
 EXCEPTION WHEN serialization_failure THEN NULL; END;
 FOR bad IN SELECT value FROM jsonb_array_elements('[["remote","remote"],["false"],[null],[1],"remote",{}]'::jsonb) LOOP
  BEGIN
   PERFORM public.eut_admin_technician_change(native_id,stamp,n_base||jsonb_build_object('service_modalities',bad),reason);
   RAISE EXCEPTION 'Native malformed accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 END LOOP;
 out:=public.eut_admin_technician_change(native_id,stamp,n_base,reason);
 IF out->'service_modalities' IS DISTINCT FROM '["onsite","remote"]'::jsonb THEN RAISE EXCEPTION 'Native omission overwrote'; END IF;
 out:=public.eut_admin_technician_change(native_id,(out->>'updated_at')::timestamptz,n_base||'{"service_modalities":[]}',reason);
 IF out->'service_modalities' IS DISTINCT FROM '[]'::jsonb THEN RAISE EXCEPTION 'Native clear failed'; END IF;
 out:=public.eut_admin_technician_change(native_id,(out->>'updated_at')::timestamptz,n_base||'{"service_modalities":null}',reason);
 IF out->'service_modalities' IS DISTINCT FROM 'null'::jsonb THEN RAISE EXCEPTION 'Native null failed'; END IF;

 snapshot:=public.eut_admin_identity_get('registry:'||registry_id);
 IF snapshot->>'technician_id' IS DISTINCT FROM registry_id::text OR snapshot->'service_modalities' IS DISTINCT FROM 'null'::jsonb
 THEN RAISE EXCEPTION 'Registry initial snapshot failed'; END IF;
 stamp:=(snapshot->>'technician_updated_at')::timestamptz;
 old_stamp:=stamp;
 out:=public.eut_admin_technician_record_save('manual','fixture-one',stamp,r_base||'{"service_modalities":["pickup_delivery","bench"]}',reason);
 stamp:=(out->>'updated_at')::timestamptz;
 snapshot:=public.eut_admin_identity_get('registry:'||registry_id);
 IF snapshot->'service_modalities' IS DISTINCT FROM '["pickup_delivery","bench"]'::jsonb
    OR (snapshot->>'technician_updated_at')::timestamptz IS DISTINCT FROM stamp
    OR out->>'technician_id' IS DISTINCT FROM registry_id::text
 THEN RAISE EXCEPTION 'Registry save/readback failed'; END IF;
 BEGIN
  PERFORM public.eut_admin_technician_record_save('manual','fixture-one',old_stamp,r_base||'{"service_modalities":["remote"]}',reason);
  RAISE EXCEPTION 'Registry stale accepted';
 EXCEPTION WHEN serialization_failure THEN NULL; END;
 FOR bad IN SELECT value FROM jsonb_array_elements('[["remote","remote"],["false"],[null],[1],"remote",{}]'::jsonb) LOOP
  BEGIN
   PERFORM public.eut_admin_technician_record_save('manual','fixture-one',stamp,r_base||jsonb_build_object('service_modalities',bad),reason);
   RAISE EXCEPTION 'Registry malformed accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 END LOOP;
 out:=public.eut_admin_technician_record_save('manual','fixture-one',NULL,r_base||'{"service_modalities":["remote"]}',reason);
 IF out->>'idempotent'<>'true' OR out->'service_modalities' IS DISTINCT FROM '["pickup_delivery","bench"]'::jsonb
 THEN RAISE EXCEPTION 'Retry overwrote declarations'; END IF;
 out:=public.eut_admin_technician_record_save('manual','fixture-one',stamp,r_base,reason);
 IF out->'service_modalities' IS DISTINCT FROM '["pickup_delivery","bench"]'::jsonb THEN RAISE EXCEPTION 'Registry omission overwrote'; END IF;
 out:=public.eut_admin_technician_record_save('manual','fixture-one',(out->>'updated_at')::timestamptz,r_base||'{"service_modalities":[]}',reason);
 IF out->'service_modalities' IS DISTINCT FROM '[]'::jsonb THEN RAISE EXCEPTION 'Registry clear failed'; END IF;
 out:=public.eut_admin_technician_record_save('manual','fixture-one',(out->>'updated_at')::timestamptz,r_base||'{"service_modalities":["remote"]}',reason);
 IF out->'service_modalities' IS DISTINCT FROM '["remote"]'::jsonb THEN RAISE EXCEPTION 'Registry remote declaration failed'; END IF;
 -- Manual creation explicitly declared; no phone => no public eligibility.
 out:=public.eut_admin_technician_record_save('manual','fixture-new',NULL,r_base||'{"service_modalities":["hybrid"]}',reason);
 IF out->>'created'<>'true' OR out->'service_modalities' IS DISTINCT FROM '["hybrid"]'::jsonb
 THEN RAISE EXCEPTION 'Registry creation failed'; END IF;
END $qa$;

-- Real request role and claim guards: authenticated client, technician, unverified admin.
DO $qa$
DECLARE uid text;
BEGIN
 FOREACH uid IN ARRAY ARRAY['00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000005'] LOOP
  PERFORM set_config('request.jwt.claim.sub',uid,false);
  BEGIN
   PERFORM public.eut_admin_technician_change('10000000-0000-4000-8000-000000000001',now(),'{}','Motivo sintético válido');
   RAISE EXCEPTION 'Unauthorized native write';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
   PERFORM public.eut_admin_technician_record_save('manual','fixture-one',now(),'{}','Motivo sintético válido');
   RAISE EXCEPTION 'Unauthorized registry write';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
   PERFORM public.eut_admin_identity_get('registry:20000000-0000-4000-8000-000000000001');
   RAISE EXCEPTION 'Unauthorized registry read';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 END LOOP;
END $qa$;
RESET ROLE;

DO $$ BEGIN
 IF (SELECT count(*) FROM public.eut_admin_management_log WHERE reason='Declaração conferida do profissional')<>9
 THEN RAISE EXCEPTION 'Unexpected audit count'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.eut_admin_management_log WHERE action='technician_comprehensive_edit'
   AND before_state->'service_modalities'='null'::jsonb AND after_state->'service_modalities'='["onsite","remote"]'::jsonb)
   OR NOT EXISTS (SELECT 1 FROM public.eut_admin_management_log WHERE action='manual_or_import_technician_updated'
   AND before_state->'service_modalities'='["pickup_delivery","bench"]'::jsonb AND after_state->'service_modalities'='[]'::jsonb)
 THEN RAISE EXCEPTION 'Missing modality audit'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.eut_technician_private_contacts WHERE user_id='00000000-0000-4000-8000-000000000003' AND allow_paid_contact)
    OR NOT EXISTS(SELECT 1 FROM eut_moderation.admin_technician_record_contacts WHERE record_id='20000000-0000-4000-8000-000000000002' AND contact_suspended)
 THEN RAISE EXCEPTION 'Contact restriction regression'; END IF;
END $$;

SET ROLE anon;
RESET request.jwt.claim.sub;
DO $qa$
DECLARE rows jsonb;
BEGIN
 SELECT jsonb_agg(t) INTO rows FROM public.eut_public_admin_technicians() t;
 IF jsonb_array_length(rows) IS DISTINCT FROM 1 OR rows->0->'service_modalities' IS DISTINCT FROM '["remote"]'::jsonb
    OR rows->0 ?| ARRAY['phone_e164','contact_suspended','source_id','origin','user_id','technician_updated_at']
 THEN RAISE EXCEPTION 'Public projection or eligibility regression'; END IF;
END $qa$;
RESET ROLE;
\echo 'H2B2B administrative persisted modality assertions PASS'
