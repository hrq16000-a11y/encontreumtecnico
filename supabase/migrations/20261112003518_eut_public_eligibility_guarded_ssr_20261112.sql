
-- EUT moderated public technician visibility. Additive, audited 2026-11-12.
SET LOCAL lock_timeout = '4s';
SET LOCAL statement_timeout = '30s';
DO $pre$
BEGIN
 IF to_regprocedure('public.eut_public_eligible_technician_ids(uuid[])') IS NOT NULL
 OR EXISTS (SELECT 1 FROM pg_namespace WHERE nspname='eut_visibility')
 OR EXISTS (SELECT 1 FROM pg_policy WHERE polrelid='public.technicians'::regclass
   AND polname IN ('eut_public_visibility_anon_guard','eut_public_visibility_auth_guard'))
 THEN RAISE EXCEPTION 'EUT precondition: migration objects already exist'; END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polrelid='public.technicians'::regclass
 AND polname='Public reads approved')
 OR current_user <> 'postgres'
 OR NOT (SELECT rolbypassrls FROM pg_roles WHERE rolname='postgres')
 OR (SELECT pg_get_userbyid(relowner) FROM pg_class WHERE oid='public.technicians'::regclass)<>'postgres'
 THEN RAISE EXCEPTION 'EUT precondition: public RLS baseline or owner invalid'; END IF;
END $pre$;
CREATE SCHEMA eut_visibility;
REVOKE ALL ON SCHEMA eut_visibility FROM PUBLIC;
GRANT USAGE ON SCHEMA eut_visibility TO anon, authenticated;
CREATE FUNCTION eut_visibility.eut_public_technician_eligible(_technician_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = 'pg_catalog'
AS $fn$
 SELECT EXISTS(
  SELECT 1 FROM public.technicians t
  WHERE t.id=_technician_id
  AND t.status='aprovado'::public.approval_status
  AND t.user_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM eut_moderation.blocked_accounts b WHERE b.user_id=t.user_id
  )
  AND NOT EXISTS (
    SELECT 1 FROM public.eut_technician_private_contacts c
    JOIN eut_moderation.blocked_phones b
      ON b.phone_digits=pg_catalog.regexp_replace(coalesce(c.phone_e164,''),'[^0-9]','','g')
    WHERE c.user_id=t.user_id AND c.phone_e164 IS NOT NULL
      AND pg_catalog.regexp_replace(c.phone_e164,'[^0-9]','','g')<>''
  )
 );
$fn$;
REVOKE ALL ON FUNCTION eut_visibility.eut_public_technician_eligible(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION eut_visibility.eut_public_technician_eligible(uuid) TO anon, authenticated;
CREATE FUNCTION public.eut_public_eligible_technician_ids(_ids uuid[])
RETURNS TABLE(technician_id uuid)
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = 'pg_catalog'
AS $rpc$
 SELECT t.id AS technician_id
 FROM public.technicians t
 WHERE _ids IS NOT NULL AND pg_catalog.cardinality(_ids) BETWEEN 1 AND 500
   AND t.id=ANY(_ids)
   AND t.status='aprovado'::public.approval_status
   AND eut_visibility.eut_public_technician_eligible(t.id)
 GROUP BY t.id ORDER BY t.id;
$rpc$;
REVOKE ALL ON FUNCTION public.eut_public_eligible_technician_ids(uuid[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.eut_public_eligible_technician_ids(uuid[]) TO anon, authenticated;
CREATE POLICY eut_public_visibility_anon_guard
 ON public.technicians AS RESTRICTIVE FOR SELECT TO anon
 USING (
   status='aprovado'::public.approval_status
   AND eut_visibility.eut_public_technician_eligible(id)
 );
CREATE POLICY eut_public_visibility_auth_guard
 ON public.technicians AS RESTRICTIVE FOR SELECT TO authenticated
 USING (
   eut_visibility.eut_public_technician_eligible(id)
   OR auth.uid()=user_id
   OR public.has_role(auth.uid(),'admin'::public.app_role)
 );
DO $check$
DECLARE expected integer; observed integer;
BEGIN
  SELECT count(*) INTO expected
  FROM public.technicians t
  WHERE t.status='aprovado'::public.approval_status AND t.user_id IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM eut_moderation.blocked_accounts b WHERE b.user_id=t.user_id)
    AND NOT EXISTS (
      SELECT 1 FROM public.eut_technician_private_contacts c
      JOIN eut_moderation.blocked_phones b
      ON b.phone_digits=pg_catalog.regexp_replace(coalesce(c.phone_e164,''),'[^0-9]','','g')
      WHERE c.user_id=t.user_id AND c.phone_e164 IS NOT NULL
        AND pg_catalog.regexp_replace(c.phone_e164,'[^0-9]','','g')<>''
    );
  SELECT count(*) INTO observed
  FROM public.eut_public_eligible_technician_ids(
   ARRAY(SELECT id FROM public.technicians WHERE status='aprovado'::public.approval_status)
  );
  IF expected<>observed THEN
    RAISE EXCEPTION 'EUT eligibility mismatch expected % got %',expected,observed;
  END IF;
END $check$;
COMMENT ON FUNCTION eut_visibility.eut_public_technician_eligible(uuid) IS 'EUT private moderation eligibility only; schema must not be exposed in PostgREST.';
COMMENT ON FUNCTION public.eut_public_eligible_technician_ids(uuid[]) IS 'EUT anonymous and authenticated ID-only eligibility; 1..500 requested candidates; no private contacts.';
SELECT pg_notify('pgrst','reload schema');
