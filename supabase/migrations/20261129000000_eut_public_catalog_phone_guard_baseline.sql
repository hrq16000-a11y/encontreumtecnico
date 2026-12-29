-- Recovered pre-H2B public projection state required by the reviewed drift guard.
-- The 2026-11-17 catalog migration created the RPC without the E.164 shape predicate.
-- The H2B1 proposal's $previous$ block and its isolated PostgreSQL workflow record the
-- exact intervening, manually applied E.164 hardening expected before 20261129050039.
-- This is a replay baseline only; production already contains H2B1 and is not modified.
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

