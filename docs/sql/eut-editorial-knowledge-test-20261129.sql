\set ON_ERROR_STOP on
-- Disposable fixture only: all test writes are rolled back.
BEGIN;
DO $$ BEGIN
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid='eut_knowledge.entries'::regclass)
     OR NOT (SELECT relrowsecurity FROM pg_class WHERE oid='eut_knowledge.revisions'::regclass) THEN
    RAISE EXCEPTION 'RLS missing';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='eut_knowledge') THEN
    RAISE EXCEPTION 'Unexpected direct policies';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.proname LIKE 'eut_admin_knowledge_%' AND p.prosecdef) THEN
    RAISE EXCEPTION 'Public RPC must be invoker';
  END IF;
  IF has_table_privilege('authenticated','eut_knowledge.entries','SELECT,INSERT,UPDATE,DELETE') OR
     has_table_privilege('authenticated','eut_knowledge.revisions','SELECT,INSERT,UPDATE,DELETE') OR
     has_table_privilege('service_role','eut_knowledge.entries','SELECT,INSERT,UPDATE,DELETE') OR
     has_table_privilege('anon','eut_knowledge.revisions','SELECT,INSERT,UPDATE,DELETE') THEN
    RAISE EXCEPTION 'Direct table grants detected';
  END IF;
END $$;
SET LOCAL ROLE anon;
DO $$ BEGIN
  BEGIN PERFORM public.eut_admin_knowledge_read(NULL,10,0); RAISE EXCEPTION 'anon read permitted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.eut_admin_knowledge_write(NULL,0,'guide','fixture','create','{}','motivo teste'); RAISE EXCEPTION 'anon write permitted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SET LOCAL ROLE service_role;
DO $$ BEGIN
  BEGIN PERFORM public.eut_admin_knowledge_read(NULL,10,0); RAISE EXCEPTION 'service_role RPC permitted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','',true);
DO $$ BEGIN
  BEGIN PERFORM public.eut_admin_knowledge_read(NULL,10,0); RAISE EXCEPTION 'missing identity admitted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
SELECT set_config('request.jwt.claims','{"user_metadata":{"role":"admin"}}',true);
DO $$ BEGIN
  BEGIN PERFORM public.eut_admin_knowledge_read(NULL,10,0); RAISE EXCEPTION 'customer admitted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM eut_knowledge.admin_write(NULL,0,'guide','fixture','create','{}','motivo teste'); RAISE EXCEPTION 'private function bypass';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
DO $$ BEGIN
  BEGIN PERFORM public.eut_admin_knowledge_write(NULL,0,'guide','fixture','create','{}','motivo teste'); RAISE EXCEPTION 'unconfirmed admin admitted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
DO $$
DECLARE
  p jsonb := '{"title":"Guia de teste","summary":"Resumo fictício","body":"Somente teste isolado","category_slug":"computadores","source_url":"https://example.invalid/reference","seo_title":"Título teste"}';
  changed jsonb;
  result jsonb;
  item uuid;
  history jsonb;
BEGIN
  BEGIN PERFORM 1 FROM eut_knowledge.entries; RAISE EXCEPTION 'admin direct table read admitted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN UPDATE eut_knowledge.revisions SET reason='motivo falso'; RAISE EXCEPTION 'admin direct audit update admitted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM public.eut_admin_knowledge_write(NULL,0,'guide','fixture','create',p || '{"actor_id":"123"}','motivo teste'); RAISE EXCEPTION 'actor spoof admitted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.eut_admin_knowledge_write(NULL,0,'guide','fixture','create',p || '{"category_slug":"unknown"}','motivo teste'); RAISE EXCEPTION 'invented category admitted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.eut_admin_knowledge_write(NULL,0,'guide','fixture','create',p || '{"source_url":"http://example.invalid"}','motivo teste'); RAISE EXCEPTION 'unsafe source admitted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.eut_admin_knowledge_write(NULL,0,'guide','fixture','create',p || '{"body":null}','motivo teste'); RAISE EXCEPTION 'null body admitted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM public.eut_admin_knowledge_write(NULL,0,'guide','fixture','create',p,'short'); RAISE EXCEPTION 'missing rationale admitted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  result := public.eut_admin_knowledge_write(NULL,0,'guide','fixture','create',p,'motivo teste de criação');
  item := (result->>'id')::uuid;
  IF result->>'status' <> 'draft' OR result->>'revision' <> '1' THEN RAISE EXCEPTION 'create state invalid'; END IF;
  BEGIN PERFORM public.eut_admin_knowledge_write(NULL,0,'guide','fixture','create',p,'motivo duplicado'); RAISE EXCEPTION 'duplicate admitted';
  EXCEPTION WHEN unique_violation THEN NULL; END;
  BEGIN PERFORM public.eut_admin_knowledge_write(item,1,NULL,NULL,'approve',NULL,'motivo aprovar'); RAISE EXCEPTION 'skipped review';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  changed := p || '{"body":"Conteúdo de revisão 2"}';
  result := public.eut_admin_knowledge_write(item,1,NULL,NULL,'save',changed,'motivo de edição');
  IF result->>'revision' <> '2' THEN RAISE EXCEPTION 'save revision invalid'; END IF;
  BEGIN PERFORM public.eut_admin_knowledge_write(item,1,NULL,NULL,'save',p,'motivo stale'); RAISE EXCEPTION 'stale write admitted';
  EXCEPTION WHEN serialization_failure THEN NULL; END;
  result := public.eut_admin_knowledge_write(item,2,NULL,NULL,'review',NULL,'motivo de revisão');
  IF result->>'status' <> 'in_review' THEN RAISE EXCEPTION 'review invalid'; END IF;
  BEGIN PERFORM public.eut_admin_knowledge_write(item,3,NULL,NULL,'approve',p,'motivo de aprovação'); RAISE EXCEPTION 'approval with content edit admitted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  result := public.eut_admin_knowledge_write(item,3,NULL,NULL,'approve',NULL,'motivo de aprovação');
  IF result->>'status' <> 'approved' THEN RAISE EXCEPTION 'approval invalid'; END IF;
  BEGIN PERFORM public.eut_admin_knowledge_write(item,4,NULL,NULL,'save',p,'motivo editar aprovado'); RAISE EXCEPTION 'approved content mutation admitted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  result := public.eut_admin_knowledge_write(item,4,NULL,NULL,'archive',NULL,'motivo arquivar');
  IF result->>'status' <> 'archived' THEN RAISE EXCEPTION 'archive invalid'; END IF;
  result := public.eut_admin_knowledge_write(item,5,NULL,NULL,'reopen',NULL,'motivo reabrir');
  IF result->>'status' <> 'draft' OR result->>'revision' <> '6' THEN RAISE EXCEPTION 'reopen invalid'; END IF;
  history := public.eut_admin_knowledge_read(item,100,0);
  IF jsonb_array_length(history) <> 6 OR history->0->>'revision' <> '6' OR history->5->'payload' IS DISTINCT FROM p
     OR history->0->'payload' IS DISTINCT FROM changed OR history->0->>'actor_id' <> auth.uid()::text
     OR history->0->>'reason' <> 'motivo reabrir' THEN RAISE EXCEPTION 'audit history mismatch'; END IF;
  history := public.eut_admin_knowledge_read(NULL,10,0);
  IF jsonb_array_length(history) <> 1 OR (history->0->'payload') ? 'body' THEN RAISE EXCEPTION 'list contract mismatch'; END IF;
  IF jsonb_array_length(public.eut_admin_knowledge_read(item,2,1)) <> 2 THEN RAISE EXCEPTION 'pagination failed'; END IF;
  BEGIN PERFORM public.eut_admin_knowledge_read(NULL,101,0); RAISE EXCEPTION 'unbounded read admitted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
END $$;
RESET ROLE;
DO $$ BEGIN
  IF (SELECT count(*) FROM eut_knowledge.entries) <> 1 OR (SELECT count(*) FROM eut_knowledge.revisions) <> 6 THEN
    RAISE EXCEPTION 'failed operations left residue';
  END IF;
END $$;
ROLLBACK;
