-- Assert only against the disposable DB with synthetic identities.
DO $$ BEGIN
  IF current_database()<>'eut_fixture' THEN RAISE EXCEPTION 'Not fixture'; END IF;
  IF EXISTS(SELECT 1 FROM public.technicians WHERE service_modalities IS NOT NULL)
     OR EXISTS(SELECT 1 FROM eut_moderation.admin_technician_records WHERE service_modalities IS NOT NULL)
  THEN RAISE EXCEPTION 'Existing declarations were fabricated'; END IF;
  IF has_function_privilege('anon','public.eut_set_my_technician_modalities(text[],timestamptz)','EXECUTE')
     OR NOT has_function_privilege('authenticated','public.eut_set_my_technician_modalities(text[],timestamptz)','EXECUTE')
     OR has_table_privilege('authenticated','eut_moderation.admin_technician_records','UPDATE')
  THEN RAISE EXCEPTION 'Unsafe permissions'; END IF;
END $$;

SET ROLE authenticated;
SET request.jwt.claim.sub='00000000-0000-4000-8000-000000000003';
DO $qa$
DECLARE stamp timestamptz; after_stamp timestamptz; payload jsonb; invalid text[];
BEGIN
  SELECT updated_at INTO stamp FROM public.technicians WHERE user_id=auth.uid();
  payload:=public.eut_set_my_technician_modalities(ARRAY['onsite','remote'],stamp);
  IF payload->>'state'<>'salvo' OR payload->>'technician_id'<>'10000000-0000-4000-8000-000000000001'
     OR NOT EXISTS(SELECT 1 FROM public.technicians WHERE user_id=auth.uid() AND service_modalities=ARRAY['onsite','remote'])
  THEN RAISE EXCEPTION 'Owner save/readback failed'; END IF;
  after_stamp:=(payload->>'updated_at')::timestamptz;
  BEGIN
    PERFORM public.eut_set_my_technician_modalities(ARRAY['hybrid'],stamp);
    RAISE EXCEPTION 'Stale save accepted';
  EXCEPTION WHEN serialization_failure THEN NULL; END;
  FOREACH invalid SLICE 1 IN ARRAY ARRAY[ARRAY['remote','remote'],ARRAY['remote','fake'],ARRAY['remote',NULL]] LOOP
    BEGIN
      PERFORM public.eut_set_my_technician_modalities(invalid,after_stamp);
      RAISE EXCEPTION 'Invalid modalities accepted';
    EXCEPTION WHEN check_violation THEN NULL; END;
  END LOOP;
  IF NOT EXISTS(SELECT 1 FROM public.technicians WHERE user_id=auth.uid() AND service_modalities=ARRAY['onsite','remote'])
  THEN RAISE EXCEPTION 'Failed writes changed saved modalities'; END IF;
  IF EXISTS(SELECT 1 FROM public.technicians WHERE user_id<>auth.uid() AND service_modalities IS NOT NULL)
  THEN RAISE EXCEPTION 'Cross-owner update'; END IF;
  PERFORM public.eut_set_my_technician_modalities(ARRAY[]::text[],after_stamp);
  IF NOT EXISTS(SELECT 1 FROM public.technicians WHERE user_id=auth.uid() AND service_modalities=ARRAY[]::text[])
  THEN RAISE EXCEPTION 'Explicit clear failed'; END IF;
END $qa$;
SET request.jwt.claim.sub='00000000-0000-4000-8000-000000000002';
DO $$ BEGIN
  BEGIN
    PERFORM public.eut_set_my_technician_modalities(ARRAY['remote'],now());
    RAISE EXCEPTION 'Client allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;

-- Registry fixtures are updated as fixture owner ONLY to test the constraint and public projection.
UPDATE eut_moderation.admin_technician_records SET service_modalities=ARRAY['pickup_delivery']
WHERE id='20000000-0000-4000-8000-000000000001';
DO $$ BEGIN
 BEGIN
  UPDATE eut_moderation.admin_technician_records SET service_modalities=ARRAY['unknown']
  WHERE id='20000000-0000-4000-8000-000000000001';
  RAISE EXCEPTION 'Registry accepted invalid code';
 EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
SET ROLE anon;
RESET request.jwt.claim.sub;
DO $qa$
DECLARE rows jsonb;
BEGIN
  SELECT jsonb_agg(t) INTO rows FROM public.eut_public_admin_technicians() t;
  IF jsonb_array_length(rows) IS DISTINCT FROM 1
    OR rows->0->'service_modalities' IS DISTINCT FROM '["pickup_delivery"]'::jsonb
    OR rows->0 ?| ARRAY['phone_e164','contact_suspended','source_id','origin','user_id']
  THEN RAISE EXCEPTION 'Public projection or eligibility regression'; END IF;
  BEGIN
    PERFORM public.eut_set_my_technician_modalities(ARRAY['remote'],now());
    RAISE EXCEPTION 'Anonymous allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $qa$;
RESET ROLE;
\echo 'H2B1 isolated modality assertions PASS'
