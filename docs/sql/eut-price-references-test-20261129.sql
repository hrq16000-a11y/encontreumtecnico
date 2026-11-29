\set ON_ERROR_STOP on
-- Disposable fixture only: all test writes are rolled back.
BEGIN;
DO $$ BEGIN
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid='eut_knowledge.price_references'::regclass)
     OR NOT (SELECT relrowsecurity FROM pg_class WHERE oid='eut_knowledge.price_revisions'::regclass) THEN
    RAISE EXCEPTION 'RLS missing';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='eut_knowledge' AND tablename IN ('price_references','price_revisions')) THEN
    RAISE EXCEPTION 'Unexpected direct policies';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.proname LIKE 'eut_admin_price_reference_%' AND p.prosecdef) THEN
    RAISE EXCEPTION 'Public RPC must be invoker';
  END IF;
  IF has_table_privilege('authenticated','eut_knowledge.price_references','SELECT,INSERT,UPDATE,DELETE') OR
     has_table_privilege('authenticated','eut_knowledge.price_revisions','SELECT,INSERT,UPDATE,DELETE') OR
     has_table_privilege('service_role','eut_knowledge.price_references','SELECT,INSERT,UPDATE,DELETE') OR
     has_table_privilege('anon','eut_knowledge.price_revisions','SELECT,INSERT,UPDATE,DELETE') THEN
    RAISE EXCEPTION 'Direct table grants detected';
  END IF;
END $$;
SET LOCAL ROLE anon;
DO $$ BEGIN
  BEGIN PERFORM public.eut_admin_price_reference_read(NULL,10,0); RAISE EXCEPTION 'anon read permitted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.eut_admin_price_reference_write(NULL,0,'service','fixture','create','{}','motivo teste'); RAISE EXCEPTION 'anon write permitted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SET LOCAL ROLE service_role;
DO $$ BEGIN
  BEGIN PERFORM public.eut_admin_price_reference_read(NULL,10,0); RAISE EXCEPTION 'service_role RPC permitted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','',true);
DO $$ BEGIN
  BEGIN PERFORM public.eut_admin_price_reference_read(NULL,10,0); RAISE EXCEPTION 'missing identity admitted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"user_metadata":{"role":"admin"}}',true);
DO $$ BEGIN
  BEGIN PERFORM public.eut_admin_price_reference_read(NULL,10,0); RAISE EXCEPTION 'customer admitted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM eut_knowledge.admin_price_write(NULL,0,'service','fixture','create','{}','motivo teste'); RAISE EXCEPTION 'private function bypass';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
DO $$ BEGIN
  BEGIN PERFORM public.eut_admin_price_reference_write(NULL,0,'service','fixture','create','{}','motivo teste'); RAISE EXCEPTION 'unconfirmed admin admitted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
DO $$
DECLARE
  p jsonb := '{"title":"Referência exclusivamente sintética","category_slug":"computadores","service_slug":"fixture-service","scope":"municipality","municipality_id":9999999,"uf":"PR","modality":"onsite_customer","complexity":"unknown","urgency":"standard","currency":"BRL","amount":{"min_cents":100,"max_cents":200,"reference_cents":150,"unit":"service"},"composition":{"labor":null,"materials":null,"travel":null},"source_org":"Organização de fixture","source_url":"https://example.invalid/reference","evidence_ref":"fixture-A","methodology":"Método de teste isolado","source_scope":"Somente teste, sem preço real","observed_on":"2020-01-01","valid_until":"2099-12-31","exposure_intent":true}';
  changed jsonb;
  result jsonb;
  item uuid;
  history jsonb;
BEGIN
  BEGIN PERFORM 1 FROM eut_knowledge.price_references; RAISE EXCEPTION 'admin direct table read admitted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN UPDATE eut_knowledge.price_revisions SET reason='motivo falso'; RAISE EXCEPTION 'admin direct audit update admitted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.eut_admin_price_reference_write(NULL,0,'service','fixture','create',p || '{"actor_id":"123"}','motivo teste'); RAISE EXCEPTION 'actor spoof admitted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.eut_admin_price_reference_write(NULL,0,'service','fixture','create',p || '{"category_slug":"unknown"}','motivo teste'); RAISE EXCEPTION 'invented category admitted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.eut_admin_price_reference_write(NULL,0,'service','fixture','create',p || '{"source_url":"http://example.invalid"}','motivo teste'); RAISE EXCEPTION 'unsafe source admitted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.eut_admin_price_reference_write(NULL,0,'service','fixture','create',p - 'amount','motivo teste'); RAISE EXCEPTION 'missing amount admitted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.eut_admin_price_reference_write(NULL,0,'service','fixture','create',p,'short'); RAISE EXCEPTION 'missing rationale admitted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  -- Every mutation below must be rejected and leave no record.
  FOR changed IN SELECT value FROM jsonb_array_elements(jsonb_build_array(
    p || '{"currency":"USD"}',
    p || '{"service_slug":"fixture-inactive"}',
    p || '{"service_slug":"inventado"}',
    p || '{"municipality_id":1234567}',
    p || '{"uf":"SP"}',
    p || '{"scope":"region","municipality_id":null}',
    p || '{"scope":"region","region_label":"Área","municipality_id":9999999}',
    p || '{"modality":"technician_address"}',
    p || '{"urgency":null}',
    p || '{"observed_on":"2020-02-30"}',
    p || '{"observed_on":"2099-01-01"}',
    p || '{"valid_until":"2019-12-31"}',
    p || '{"source_url":"https://example.invalid/?token=fixture"}',
    p - 'source_url' - 'evidence_ref',
    p || '{"exposure_intent":"true"}',
    p || '{"amount":{"min_cents":-1,"max_cents":200,"unit":"service"}}',
    p || '{"amount":{"min_cents":201,"max_cents":200,"unit":"service"}}',
    p || '{"amount":{"min_cents":100.5,"max_cents":200,"unit":"service"}}',
    p || '{"amount":{"min_cents":"100","max_cents":200,"unit":"service"}}',
    p || '{"amount":{"min_cents":null,"max_cents":200,"unit":"service"}}',
    p || '{"amount":{"min_cents":100,"max_cents":200,"reference_cents":201,"unit":"service"}}',
    p || '{"amount":{"min_cents":100,"max_cents":9007199254740992,"unit":"service"}}',
    p || '{"amount":{"min_cents":100,"max_cents":200}}',
    p || '{"composition":{"labor":null,"materials":null}}',
    p || '{"composition":{"labor":0,"materials":null,"travel":null}}'
  )) LOOP
    BEGIN
      PERFORM public.eut_admin_price_reference_write(NULL,0,'service','bad','create',changed,'motivo teste de rejeição');
      RAISE EXCEPTION 'Invalid payload accepted: %', changed;
    EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  END LOOP;
  BEGIN PERFORM public.eut_admin_price_reference_write(NULL,0,'contact','bad','create',p,'motivo taxa de contato'); RAISE EXCEPTION 'Contact fee admitted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.eut_admin_price_reference_write(NULL,0,'advertising','bad','create',p,'motivo campanha'); RAISE EXCEPTION 'Advertising admitted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.eut_admin_price_reference_write(NULL,0,'material','bad','create',p,'motivo material público'); RAISE EXCEPTION 'Standalone material exposure admitted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.eut_admin_price_reference_write(NULL,0,'displacement','bad','create',p,'motivo deslocamento público'); RAISE EXCEPTION 'Standalone travel exposure admitted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  -- Positive regional, per-km and unknown component contract; roll back this subsection.
  BEGIN
    changed := p || '{"scope":"region","municipality_id":null,"region_label":"Área de fixture","exposure_intent":false,"amount":{"min_cents":0,"max_cents":0,"unit":"km"},"composition":{"labor":null,"materials":null,"travel":{"min_cents":0,"max_cents":0,"unit":"km"}}}';
    result := public.eut_admin_price_reference_write(NULL,0,'displacement','region-fixture','create',changed,'motivo teste região');
    IF result->>'status' <> 'draft' THEN RAISE EXCEPTION 'Regional fixture rejected'; END IF;
    RAISE EXCEPTION USING ERRCODE='PZ001', MESSAGE='discard positive fixture';
  EXCEPTION WHEN SQLSTATE 'PZ001' THEN NULL; END;
  BEGIN
    changed := p || '{"valid_until":"2020-01-01"}';
    result := public.eut_admin_price_reference_write(NULL,0,'service','expired','create',changed,'motivo teste vencido');
    item := (result->>'id')::uuid;
    PERFORM public.eut_admin_price_reference_write(item,1,NULL,NULL,'review',NULL,'motivo revisar vencido');
    BEGIN PERFORM public.eut_admin_price_reference_write(item,2,NULL,NULL,'approve',NULL,'motivo aprovar vencido'); RAISE EXCEPTION 'Expired approval admitted';
    EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
    RAISE EXCEPTION USING ERRCODE='PZ001', MESSAGE='discard expired fixture';
  EXCEPTION WHEN SQLSTATE 'PZ001' THEN NULL; END;
  result := public.eut_admin_price_reference_write(NULL,0,'service','fixture','create',p,'motivo teste de criação');
  item := (result->>'id')::uuid;
  IF result->>'status' <> 'draft' OR result->>'revision' <> '1' THEN RAISE EXCEPTION 'create state invalid'; END IF;
  BEGIN PERFORM public.eut_admin_price_reference_write(NULL,0,'service','fixture','create',p,'motivo duplicado'); RAISE EXCEPTION 'duplicate admitted';
  EXCEPTION WHEN unique_violation THEN NULL; END;
  BEGIN PERFORM public.eut_admin_price_reference_write(item,1,NULL,NULL,'approve',NULL,'motivo aprovar'); RAISE EXCEPTION 'skipped review';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  changed := p || '{"title":"Referência revisada de fixture"}';
  result := public.eut_admin_price_reference_write(item,1,NULL,NULL,'save',changed,'motivo de edição');
  IF result->>'revision' <> '2' THEN RAISE EXCEPTION 'save revision invalid'; END IF;
  BEGIN PERFORM public.eut_admin_price_reference_write(item,1,NULL,NULL,'save',p,'motivo stale'); RAISE EXCEPTION 'stale write admitted';
  EXCEPTION WHEN serialization_failure THEN NULL; END;
  result := public.eut_admin_price_reference_write(item,2,NULL,NULL,'review',NULL,'motivo de revisão');
  IF result->>'status' <> 'in_review' THEN RAISE EXCEPTION 'review invalid'; END IF;
  BEGIN PERFORM public.eut_admin_price_reference_write(item,3,NULL,NULL,'approve',p,'motivo de aprovação'); RAISE EXCEPTION 'approval with content edit admitted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  result := public.eut_admin_price_reference_write(item,3,NULL,NULL,'approve',NULL,'motivo de aprovação');
  IF result->>'status' <> 'approved' THEN RAISE EXCEPTION 'approval invalid'; END IF;
  BEGIN PERFORM public.eut_admin_price_reference_write(item,4,NULL,NULL,'save',p,'motivo editar aprovado'); RAISE EXCEPTION 'approved content mutation admitted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  result := public.eut_admin_price_reference_write(item,4,NULL,NULL,'archive',NULL,'motivo arquivar');
  IF result->>'status' <> 'archived' THEN RAISE EXCEPTION 'archive invalid'; END IF;
  result := public.eut_admin_price_reference_write(item,5,NULL,NULL,'reopen',NULL,'motivo reabrir');
  IF result->>'status' <> 'draft' OR result->>'revision' <> '6' THEN RAISE EXCEPTION 'reopen invalid'; END IF;
  history := public.eut_admin_price_reference_read(item,100,0);
  IF jsonb_array_length(history) <> 6 OR history->0->>'revision' <> '6' OR history->5->'payload' IS DISTINCT FROM p
     OR history->0->'payload' IS DISTINCT FROM changed OR history->0->>'actor_id' <> auth.uid()::text
     OR history->0->>'reason' <> 'motivo reabrir' THEN RAISE EXCEPTION 'audit history mismatch'; END IF;
  history := public.eut_admin_price_reference_read(NULL,10,0);
  IF jsonb_array_length(history) <> 1 OR (history->0->'payload') ?| ARRAY['evidence_ref','methodology','source_url'] THEN RAISE EXCEPTION 'list contract mismatch'; END IF;
  IF jsonb_array_length(public.eut_admin_price_reference_read(item,2,1)) <> 2 THEN RAISE EXCEPTION 'pagination failed'; END IF;
  BEGIN PERFORM public.eut_admin_price_reference_read(NULL,101,0); RAISE EXCEPTION 'unbounded read admitted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
END $$;
RESET ROLE;
DO $$ BEGIN
  IF (SELECT count(*) FROM eut_knowledge.price_references) <> 1 OR (SELECT count(*) FROM eut_knowledge.price_revisions) <> 6 THEN
    RAISE EXCEPTION 'failed operations left residue';
  END IF;
END $$;
ROLLBACK;
