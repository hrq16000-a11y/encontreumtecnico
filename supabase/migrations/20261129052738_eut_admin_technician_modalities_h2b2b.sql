-- H2B2B: extend existing admin RPCs, no new table/RPC/ACL/backfill.
-- Guard exact reviewed definitions; migration is atomic and aborts on drift.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
DO $h2b2b$
DECLARE v_def text;
BEGIN

  v_def:=pg_get_functiondef('public.eut_admin_identity_get(text)'::regprocedure);
  IF md5(v_def)<>'1d0291b93eff305990858944607b57c2' THEN RAISE EXCEPTION 'H2B2B baseline drift: eut_admin_identity_get'; END IF;
  v_def:=replace(v_def,$old$  v_saved eut_moderation.admin_technician_identity%ROWTYPE;$old$,$new$  v_saved eut_moderation.admin_technician_identity%ROWTYPE;
  v_modality_snapshot jsonb := '{}'::jsonb;$new$);
  v_def:=replace(v_def,$old$    SELECT EXISTS(SELECT 1 FROM eut_moderation.admin_technician_records r
      WHERE r.id=substring(v_key from 10)::uuid) INTO v_exists;$old$,$new$    SELECT jsonb_build_object('technician_id',r.id,'technician_updated_at',r.updated_at,
        'service_modalities',r.service_modalities) INTO v_modality_snapshot
      FROM eut_moderation.admin_technician_records r WHERE r.id=substring(v_key from 10)::uuid;
    v_exists:=FOUND;$new$);
  v_def:=replace(v_def,$old$'updated_at',v_saved.updated_at);$old$,$new$'updated_at',v_saved.updated_at) || v_modality_snapshot;$new$);
  v_def:=replace(v_def,$old$'updated_at',null);$old$,$new$'updated_at',null) || v_modality_snapshot;$new$);
  EXECUTE v_def;

  v_def:=pg_get_functiondef('public.eut_admin_technician_change(uuid,timestamp with time zone,jsonb,text)'::regprocedure);
  IF md5(v_def)<>'40b3e997202279aaa5f7ebf7b4705e7e' THEN RAISE EXCEPTION 'H2B2B baseline drift: eut_admin_technician_change'; END IF;
  v_def:=replace(v_def,$old$  v_services text[];$old$,$new$  v_services text[];
  v_modalities text[];$new$);
  v_def:=replace(v_def,$old$'category_slugs','service_slugs','phone_action','phone_e164','allow_paid_contact'))$old$,$new$'category_slugs','service_slugs','phone_action','phone_e164','allow_paid_contact','service_modalities'))$new$);
  v_def:=replace(v_def,$old$  IF jsonb_typeof(_payload->'base_city_ibge_id')$old$,$new$  v_modalities:=v_before.service_modalities;
  -- Optional declaration: omission preserves, JSON null/empty clears; only strings.
  IF _payload ? 'service_modalities' THEN
    IF jsonb_typeof(_payload->'service_modalities')='null' THEN
      v_modalities:=NULL;
    ELSIF jsonb_typeof(_payload->'service_modalities')='array' THEN
      IF EXISTS (SELECT 1 FROM jsonb_array_elements(_payload->'service_modalities') x
        WHERE jsonb_typeof(x)<>'string') THEN
        RAISE EXCEPTION 'Modalidades inválidas' USING ERRCODE='22023'; END IF;
      v_modalities:=ARRAY(SELECT x FROM jsonb_array_elements_text(_payload->'service_modalities') x);
      IF cardinality(v_modalities)>5 OR cardinality(v_modalities)<>(SELECT count(DISTINCT x) FROM unnest(v_modalities) x)
        OR NOT v_modalities <@ ARRAY['onsite','bench','pickup_delivery','remote','hybrid']::text[] THEN
        RAISE EXCEPTION 'Modalidades inválidas ou repetidas' USING ERRCODE='22023'; END IF;
    ELSE
      RAISE EXCEPTION 'Modalidades inválidas' USING ERRCODE='22023';
    END IF;
  END IF;

  IF jsonb_typeof(_payload->'base_city_ibge_id')$new$);
  v_def:=replace(v_def,$old$    coverage_city_ids=v_coverage,service_radius_km=v_radius$old$,$new$    coverage_city_ids=v_coverage,service_radius_km=v_radius,service_modalities=v_modalities$new$);
  v_def:=replace(v_def,$old$'categories',v_before.specialties,'services',v_before.service_slugs,$old$,$new$'categories',v_before.specialties,'services',v_before.service_slugs,
      'service_modalities',v_before.service_modalities,$new$);
  v_def:=replace(v_def,$old$'categories',v_after.specialties,'services',v_after.service_slugs,$old$,$new$'categories',v_after.specialties,'services',v_after.service_slugs,
      'service_modalities',v_after.service_modalities,$new$);
  v_def:=replace(v_def,$old$'updated_at',v_after.updated_at,'status',v_after.status::text,$old$,$new$'updated_at',v_after.updated_at,'status',v_after.status::text,
    'service_modalities',v_after.service_modalities,$new$);
  EXECUTE v_def;

  v_def:=pg_get_functiondef('public.eut_admin_technician_record_save(text,text,timestamp with time zone,jsonb,text)'::regprocedure);
  IF md5(v_def)<>'a4ebdba00bfc0032d8e70d00fc810bf8' THEN RAISE EXCEPTION 'H2B2B baseline drift: eut_admin_technician_record_save'; END IF;
  v_def:=replace(v_def,$old$  v_services text[];$old$,$new$  v_services text[];
  v_modalities text[];$new$);
  v_def:=replace(v_def,$old$'phone_action','phone_e164','contact_suspended'))$old$,$new$'phone_action','phone_e164','contact_suspended','service_modalities'))$new$);
  v_def:=replace(v_def,$old$'technician_id',v_existing.id,'updated_at',v_existing.updated_at);$old$,$new$'technician_id',v_existing.id,'updated_at',v_existing.updated_at,
        'service_modalities',v_existing.service_modalities);$new$);
  v_def:=replace(v_def,$old$  IF v_phone_action='replace' THEN
    IF EXISTS (SELECT 1 FROM eut_moderation.blocked_phones b$old$,$new$  v_modalities:=v_existing.service_modalities;
  -- Optional declaration: omission preserves, JSON null/empty clears; only strings.
  IF _payload ? 'service_modalities' THEN
    IF jsonb_typeof(_payload->'service_modalities')='null' THEN
      v_modalities:=NULL;
    ELSIF jsonb_typeof(_payload->'service_modalities')='array' THEN
      IF EXISTS (SELECT 1 FROM jsonb_array_elements(_payload->'service_modalities') x
        WHERE jsonb_typeof(x)<>'string') THEN
        RAISE EXCEPTION 'Modalidades inválidas' USING ERRCODE='22023'; END IF;
      v_modalities:=ARRAY(SELECT x FROM jsonb_array_elements_text(_payload->'service_modalities') x);
      IF cardinality(v_modalities)>5 OR cardinality(v_modalities)<>(SELECT count(DISTINCT x) FROM unnest(v_modalities) x)
        OR NOT v_modalities <@ ARRAY['onsite','bench','pickup_delivery','remote','hybrid']::text[] THEN
        RAISE EXCEPTION 'Modalidades inválidas ou repetidas' USING ERRCODE='22023'; END IF;
    ELSE
      RAISE EXCEPTION 'Modalidades inválidas' USING ERRCODE='22023';
    END IF;
  END IF;

  IF v_phone_action='replace' THEN
    IF EXISTS (SELECT 1 FROM eut_moderation.blocked_phones b$new$);
  v_def:=replace(v_def,$old$category_slugs,service_slugs,admin_active,is_demo)
    VALUES$old$,$new$category_slugs,service_slugs,admin_active,is_demo,service_modalities)
    VALUES$new$);
  v_def:=replace(v_def,$old$v_categories,v_services,v_active,v_demo) RETURNING$old$,$new$v_categories,v_services,v_active,v_demo,v_modalities) RETURNING$new$);
  v_def:=replace(v_def,$old$category_slugs=v_categories,service_slugs=v_services,
      admin_active$old$,$new$category_slugs=v_categories,service_slugs=v_services,service_modalities=v_modalities,
      admin_active$new$);
  v_def:=replace(v_def,$old$'ddd',v_existing.ddd,'active',v_existing.admin_active,$old$,$new$'ddd',v_existing.ddd,'active',v_existing.admin_active,
      'service_modalities',v_existing.service_modalities,$new$);
  v_def:=replace(v_def,$old$'ddd',v_after.ddd,'active',v_after.admin_active,$old$,$new$'ddd',v_after.ddd,'active',v_after.admin_active,
      'service_modalities',v_after.service_modalities,$new$);
  v_def:=replace(v_def,$old$'admin_active',v_after.admin_active,'contact_suspended'$old$,$new$'service_modalities',v_after.service_modalities,
    'admin_active',v_after.admin_active,'contact_suspended'$new$);
  EXECUTE v_def;
END $h2b2b$;
COMMIT;
