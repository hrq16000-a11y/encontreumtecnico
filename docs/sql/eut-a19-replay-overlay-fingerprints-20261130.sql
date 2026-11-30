-- A1.9 / #595: metadata-only fingerprint of two verified historical overlays.
-- Read-only. No RPC invocation, personal rows, DDL, repair or migration application.
-- This compares historical replay to the separately verified production definitions;
-- a match is not full parity, a backup or approval to apply either definition.
WITH expected(signature, historical_md5, historical_chars, production_md5, production_chars, volatility) AS (
  VALUES
    ('public.eut_admin_users_unified_360(text,text,text,integer,text,text)',
     'f974c83d11911af60e29c6065b8aed70', 24404,
     'dcc84f415eb99c8778a696626790fef4', 24514, 's'),
    ('public.eut_admin_technician_record_archive(uuid,timestamptz,text,text)',
     'ef01e3da51e5ac82b7c537958ce61baa', 2533,
     '257920890a384a536d2d6f58ec07e3ef', 3214, 'v')
), observed AS (
  SELECT e.*, p.oid, md5(p.prosrc) AS body_md5, length(p.prosrc) AS body_chars,
         pg_get_userbyid(p.proowner) AS owner, p.prosecdef AS security_definer,
         p.proconfig AS settings, p.provolatile::text AS actual_volatility,
         CASE WHEN p.oid IS NOT NULL THEN has_function_privilege('anon',p.oid,'EXECUTE') END AS anon_execute,
         CASE WHEN p.oid IS NOT NULL THEN has_function_privilege('authenticated',p.oid,'EXECUTE') END AS authenticated_execute,
         CASE WHEN p.oid IS NOT NULL THEN has_function_privilege('service_role',p.oid,'EXECUTE') END AS service_role_execute
  FROM expected e
  LEFT JOIN pg_catalog.pg_proc p ON p.oid=pg_catalog.to_regprocedure(e.signature)
)
SELECT signature, body_md5, body_chars,
       CASE WHEN oid IS NULL THEN 'MISSING'
            WHEN body_md5=production_md5 AND body_chars=production_chars THEN 'PRODUCTION_SOURCE_MATCH'
            WHEN body_md5=historical_md5 AND body_chars=historical_chars THEN 'HISTORICAL_REPLAY_MATCH'
            ELSE 'UNEXPECTED_SOURCE_DRIFT' END AS source_status,
       owner, security_definer, settings, actual_volatility,
       anon_execute, authenticated_execute, service_role_execute,
       CASE WHEN owner='postgres' AND security_definer IS TRUE
                 AND settings=ARRAY['search_path=pg_catalog']::text[]
                 AND actual_volatility=volatility
                 AND anon_execute IS FALSE AND authenticated_execute IS TRUE
                 AND service_role_execute IS TRUE
            THEN 'METADATA_MATCH_ONLY' ELSE 'REVIEW_METADATA' END AS metadata_status
FROM observed
ORDER BY signature;
