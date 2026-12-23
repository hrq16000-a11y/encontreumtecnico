-- H2B1: additive schema and self-service write, never backfill or change eligibility.
-- Source projection: metadata-only snapshot of the active RPC, 2026-11-29.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

ALTER TABLE public.technicians ADD COLUMN service_modalities text[];
ALTER TABLE eut_moderation.admin_technician_records ADD COLUMN service_modalities text[];

-- Unknown is represented by NULL or an empty array. Reject arbitrary text,
-- duplicates, NULL elements and multidimensional/nonstandard arrays.
ALTER TABLE public.technicians
  ADD CONSTRAINT technicians_service_modalities_check CHECK (
    service_modalities IS NULL OR (
      (cardinality(service_modalities)=0 OR (array_ndims(service_modalities)=1 AND array_lower(service_modalities,1)=1))
      AND array_position(service_modalities,NULL) IS NULL
      AND service_modalities <@ ARRAY['onsite','bench','pickup_delivery','remote','hybrid']::text[]
      AND cardinality(service_modalities) =
        (CASE WHEN 'onsite'=ANY(service_modalities) THEN 1 ELSE 0 END) +
        (CASE WHEN 'bench'=ANY(service_modalities) THEN 1 ELSE 0 END) +
        (CASE WHEN 'pickup_delivery'=ANY(service_modalities) THEN 1 ELSE 0 END) +
        (CASE WHEN 'remote'=ANY(service_modalities) THEN 1 ELSE 0 END) +
        (CASE WHEN 'hybrid'=ANY(service_modalities) THEN 1 ELSE 0 END)
    )
  );

ALTER TABLE eut_moderation.admin_technician_records
  ADD CONSTRAINT admin_technician_records_service_modalities_check CHECK (
    service_modalities IS NULL OR (
      (cardinality(service_modalities)=0 OR (array_ndims(service_modalities)=1 AND array_lower(service_modalities,1)=1))
      AND array_position(service_modalities,NULL) IS NULL
      AND service_modalities <@ ARRAY['onsite','bench','pickup_delivery','remote','hybrid']::text[]
      AND cardinality(service_modalities) =
        (CASE WHEN 'onsite'=ANY(service_modalities) THEN 1 ELSE 0 END) +
        (CASE WHEN 'bench'=ANY(service_modalities) THEN 1 ELSE 0 END) +
        (CASE WHEN 'pickup_delivery'=ANY(service_modalities) THEN 1 ELSE 0 END) +
        (CASE WHEN 'remote'=ANY(service_modalities) THEN 1 ELSE 0 END) +
        (CASE WHEN 'hybrid'=ANY(service_modalities) THEN 1 ELSE 0 END)
    )
  );

-- Keep exact existing public projection + eligibility, signature and ACL.
-- Abort if the active function no longer matches the reviewed definition.
DO $guard$
DECLARE v_expected text := $previous$CREATE OR REPLACE FUNCTION public.eut_public_admin_technicians(_slug text DEFAULT NULL::text, _category text DEFAULT NULL::text, _service text DEFAULT NULL::text, _uf text DEFAULT NULL::text, _city text DEFAULT NULL::text, _region text DEFAULT NULL::text, _limit integer DEFAULT 200, _offset integer DEFAULT 0)
 RETURNS SETOF jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
  SELECT jsonb_build_object(
    'id', r.id,
    'public_slug', 'tecnico-' || replace(r.id::text, '-', ''),
    'display_name', r.display_name,
    'specialties', r.category_slugs,
    'service_slugs', r.service_slugs,
    'city', coalesce(base.name, 'Município não informado'),
    'state_uf', coalesce(base.uf, r.declared_uf),
    'covers_entire_state', r.covers_entire_uf,
    'neighborhood', NULL,
    'region', coalesce(NULLIF(r.coverage_notes, ''), r.region_approx),
    'bio', NULL,
    'avatar_path', NULL,
    'service_radius_km', NULL,
    'coverage_city_ids', coalesce((SELECT jsonb_agg(cover.city_ibge_id ORDER BY cover.city_ibge_id)
      FROM eut_moderation.admin_technician_coverage cover WHERE cover.record_id=r.id), '[]'::jsonb)
  )
  FROM eut_moderation.admin_technician_records r
  JOIN eut_moderation.admin_technician_record_contacts c ON c.record_id=r.id
  LEFT JOIN public.eut_ibge_municipalities base ON base.id=r.city_ibge_id
  WHERE r.admin_active = true AND r.is_demo = false AND r.archived_at IS NULL
    AND c.contact_suspended = false
    AND c.phone_e164 ~ '^[+]55[1-9]{2}[2-9][0-9]{7,8}$'
    AND NOT EXISTS (SELECT 1 FROM eut_moderation.blocked_phones b
      WHERE b.phone_digits=regexp_replace(c.phone_e164,'[^0-9]','','g'))
    AND (_slug IS NULL OR 'tecnico-' || replace(r.id::text, '-', '') = _slug)
    AND (_category IS NULL OR _category = ANY(r.category_slugs))
    AND (_service IS NULL OR _service = ANY(r.service_slugs))
    AND (_uf IS NULL OR base.uf = _uf OR r.declared_uf = _uf OR EXISTS (
      SELECT 1 FROM eut_moderation.admin_technician_coverage ac
      JOIN public.eut_ibge_municipalities m ON m.id=ac.city_ibge_id
      WHERE ac.record_id=r.id AND m.uf=_uf))
    AND (_city IS NULL OR base.name ILIKE '%' || _city || '%' OR
      (r.covers_entire_uf AND coalesce(base.uf,r.declared_uf)=_uf) OR EXISTS (
      SELECT 1 FROM eut_moderation.admin_technician_coverage ac
      JOIN public.eut_ibge_municipalities m ON m.id=ac.city_ibge_id
      WHERE ac.record_id=r.id AND m.name ILIKE '%' || _city || '%'))
    AND (_region IS NULL OR coalesce(r.coverage_notes,r.region_approx,'') ILIKE '%' || _region || '%')
  ORDER BY r.created_at DESC,r.id
  LIMIT least(greatest(coalesce(_limit,200),1),200)
  OFFSET greatest(coalesce(_offset,0),0);
$function$
$previous$;
BEGIN
  IF pg_get_functiondef('public.eut_public_admin_technicians(text,text,text,text,text,text,integer,integer)'::regprocedure) IS DISTINCT FROM v_expected
  THEN RAISE EXCEPTION 'Public catalog RPC drift: review before applying'; END IF;
END $guard$;

CREATE OR REPLACE FUNCTION public.eut_public_admin_technicians(_slug text DEFAULT NULL::text, _category text DEFAULT NULL::text, _service text DEFAULT NULL::text, _uf text DEFAULT NULL::text, _city text DEFAULT NULL::text, _region text DEFAULT NULL::text, _limit integer DEFAULT 200, _offset integer DEFAULT 0)
 RETURNS SETOF jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
  SELECT jsonb_build_object(
    'id', r.id,
    'public_slug', 'tecnico-' || replace(r.id::text, '-', ''),
    'display_name', r.display_name,
    'specialties', r.category_slugs,
    'service_modalities', r.service_modalities,
    'service_slugs', r.service_slugs,
    'city', coalesce(base.name, 'Município não informado'),
    'state_uf', coalesce(base.uf, r.declared_uf),
    'covers_entire_state', r.covers_entire_uf,
    'neighborhood', NULL,
    'region', coalesce(NULLIF(r.coverage_notes, ''), r.region_approx),
    'bio', NULL,
    'avatar_path', NULL,
    'service_radius_km', NULL,
    'coverage_city_ids', coalesce((SELECT jsonb_agg(cover.city_ibge_id ORDER BY cover.city_ibge_id)
      FROM eut_moderation.admin_technician_coverage cover WHERE cover.record_id=r.id), '[]'::jsonb)
  )
  FROM eut_moderation.admin_technician_records r
  JOIN eut_moderation.admin_technician_record_contacts c ON c.record_id=r.id
  LEFT JOIN public.eut_ibge_municipalities base ON base.id=r.city_ibge_id
  WHERE r.admin_active = true AND r.is_demo = false AND r.archived_at IS NULL
    AND c.contact_suspended = false
    AND c.phone_e164 ~ '^[+]55[1-9]{2}[2-9][0-9]{7,8}$'
    AND NOT EXISTS (SELECT 1 FROM eut_moderation.blocked_phones b
      WHERE b.phone_digits=regexp_replace(c.phone_e164,'[^0-9]','','g'))
    AND (_slug IS NULL OR 'tecnico-' || replace(r.id::text, '-', '') = _slug)
    AND (_category IS NULL OR _category = ANY(r.category_slugs))
    AND (_service IS NULL OR _service = ANY(r.service_slugs))
    AND (_uf IS NULL OR base.uf = _uf OR r.declared_uf = _uf OR EXISTS (
      SELECT 1 FROM eut_moderation.admin_technician_coverage ac
      JOIN public.eut_ibge_municipalities m ON m.id=ac.city_ibge_id
      WHERE ac.record_id=r.id AND m.uf=_uf))
    AND (_city IS NULL OR base.name ILIKE '%' || _city || '%' OR
      (r.covers_entire_uf AND coalesce(base.uf,r.declared_uf)=_uf) OR EXISTS (
      SELECT 1 FROM eut_moderation.admin_technician_coverage ac
      JOIN public.eut_ibge_municipalities m ON m.id=ac.city_ibge_id
      WHERE ac.record_id=r.id AND m.name ILIKE '%' || _city || '%'))
    AND (_region IS NULL OR coalesce(r.coverage_notes,r.region_approx,'') ILIKE '%' || _region || '%')
  ORDER BY r.created_at DESC,r.id
  LIMIT least(greatest(coalesce(_limit,200),1),200)
  OFFSET greatest(coalesce(_offset,0),0);
$function$;

-- Same ownership and operational guards as existing self-service coverage RPC.
-- No caller-supplied user or technician ID. Require optimistic concurrency.
CREATE FUNCTION public.eut_set_my_technician_modalities(_modalities text[], _expected_updated_at timestamptz)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $function$
DECLARE v_uid uuid := auth.uid(); v_id uuid; v_updated timestamptz;
BEGIN
  IF v_uid IS NULL OR NOT public.eut_account_operational()
    OR NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id=v_uid AND r.role='tecnico'::public.app_role)
  THEN RAISE EXCEPTION 'authenticated technician account required' USING ERRCODE='42501'; END IF;
  IF _expected_updated_at IS NULL OR _modalities IS NULL
  THEN RAISE EXCEPTION 'profile version and explicit modality list required' USING ERRCODE='22023'; END IF;

  UPDATE public.technicians t SET service_modalities=_modalities, updated_at=clock_timestamp()
  WHERE t.user_id=v_uid AND t.status='aprovado'::public.approval_status
    AND t.updated_at=_expected_updated_at
  RETURNING t.id,t.updated_at INTO v_id,v_updated;
  IF v_id IS NULL THEN
    RAISE EXCEPTION 'published profile or current version required' USING ERRCODE='40001';
  END IF;
  RETURN jsonb_build_object('state','salvo','technician_id',v_id,'updated_at',v_updated);
END $function$;
REVOKE ALL ON FUNCTION public.eut_set_my_technician_modalities(text[],timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.eut_set_my_technician_modalities(text[],timestamptz) TO authenticated, service_role;
COMMIT;

