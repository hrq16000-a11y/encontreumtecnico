-- A1.9: READ-ONLY preflight before any A1.2/A1.3/A1.5/A1.6 installation.
-- Run separately on the exact dedicated EUT database. No business rows, secrets,
-- mutations, migrations or flags. Any failed check requires review; PASS means
-- metadata compatible only, NOT approval, backup, staging parity or release.
WITH required_columns(relation, column_name, column_type) AS (
  VALUES
    ('auth.users', 'id', 'uuid'),
    ('auth.users', 'email', 'character varying(255)'),
    ('auth.users', 'phone', 'text'),
    ('auth.users', 'email_confirmed_at', 'timestamp with time zone'),
    ('auth.users', 'deleted_at', 'timestamp with time zone'),
    ('auth.users', 'banned_until', 'timestamp with time zone'),
    ('auth.users', 'is_anonymous', 'boolean'),
    ('auth.users', 'created_at', 'timestamp with time zone'),
    ('auth.users', 'last_sign_in_at', 'timestamp with time zone'),
    ('auth.users', 'raw_user_meta_data', 'jsonb'),
    ('auth.sessions', 'id', 'uuid'),
    ('auth.sessions', 'user_id', 'uuid'),
    ('auth.sessions', 'not_after', 'timestamp with time zone'),
    ('public.profiles', 'id', 'uuid'),
    ('public.profiles', 'full_name', 'text'),
    ('public.profiles', 'avatar_url', 'text'),
    ('public.profiles', 'created_at', 'timestamp with time zone'),
    ('public.profiles', 'updated_at', 'timestamp with time zone'),
    ('public.user_roles', 'user_id', 'uuid'),
    ('public.user_roles', 'role', 'app_role'),
    ('public.technicians', 'id', 'uuid'),
    ('public.technicians', 'user_id', 'uuid'),
    ('public.technicians', 'display_name', 'text'),
    ('public.technicians', 'status', 'approval_status'),
    ('public.technicians', 'city', 'text'),
    ('public.technicians', 'state_uf', 'text'),
    ('public.technicians', 'specialties', 'text[]'),
    ('public.technicians', 'service_slugs', 'text[]'),
    ('public.technicians', 'created_at', 'timestamp with time zone'),
    ('public.technicians', 'public_slug', 'text'),
    ('public.eut_ibge_municipalities', 'id', 'integer'),
    ('public.eut_ibge_municipalities', 'name', 'text'),
    ('public.eut_ibge_municipalities', 'uf', 'text'),
    ('public.eut_admin_management_log', 'id', 'bigint'),
    ('public.eut_admin_management_log', 'actor_id', 'uuid'),
    ('public.eut_admin_management_log', 'target_type', 'text'),
    ('public.eut_admin_management_log', 'target_key', 'text'),
    ('public.eut_admin_management_log', 'action', 'text'),
    ('public.eut_admin_management_log', 'reason', 'text'),
    ('public.eut_admin_management_log', 'before_state', 'jsonb'),
    ('public.eut_admin_management_log', 'after_state', 'jsonb'),
    ('public.eut_technician_private_contacts', 'user_id', 'uuid'),
    ('public.eut_technician_private_contacts', 'phone_e164', 'text'),
    ('public.legacy_review_profiles', 'kind', 'text'),
    ('public.legacy_review_profiles', 'slug', 'text'),
    ('public.legacy_review_profiles', 'title', 'text'),
    ('public.legacy_review_profiles', 'location1', 'text'),
    ('public.legacy_review_profiles', 'location2', 'text'),
    ('public.legacy_review_profiles', 'location3', 'text'),
    ('public.legacy_review_profiles', 'source_key', 'text'),
    ('public.legacy_review_profiles', 'wp_post_id', 'bigint'),
    ('public.legacy_review_profiles', 'wp_user_id', 'bigint'),
    ('public.legacy_review_profiles', 'imported_at', 'timestamp with time zone'),
    ('public.legacy_review_profiles', 'review_status', 'text'),
    ('public.legacy_review_profiles', 'source_status', 'text'),
    ('public.legacy_review_profiles', 'demo_candidate', 'boolean'),
    ('public.legacy_review_profiles', 'wp_sector_tags', 'text[]'),
    ('public.legacy_review_profiles', 'specialty_title', 'text'),
    ('public.legacy_review_profiles', 'locality_quality', 'text'),
    ('public.legacy_review_profiles', 'specialty_present', 'boolean'),
    ('public.eut_legacy_profile_management', 'state_uf', 'text'),
    ('public.eut_legacy_profile_management', 'created_at', 'timestamp with time zone'),
    ('public.eut_legacy_profile_management', 'source_key', 'text'),
    ('public.eut_legacy_profile_management', 'updated_at', 'timestamp with time zone'),
    ('public.eut_legacy_profile_management', 'updated_by', 'uuid'),
    ('public.eut_legacy_profile_management', 'wp_post_id', 'bigint'),
    ('public.eut_legacy_profile_management', 'admin_notes', 'text'),
    ('public.eut_legacy_profile_management', 'municipality', 'text'),
    ('public.eut_legacy_profile_management', 'neighborhood', 'text'),
    ('public.eut_legacy_profile_management', 'record_state', 'text'),
    ('public.eut_legacy_profile_management', 'corrected_name', 'text'),
    ('public.eut_legacy_profile_management', 'coverage_notes', 'text'),
    ('public.eut_legacy_profile_management', 'service_status', 'text'),
    ('public.eut_legacy_profile_management', 'location_status', 'text'),
    ('public.eut_legacy_profile_management', 'public_description', 'text'),
    ('public.eut_legacy_profile_management', 'verification_basis', 'text'),
    ('public.eut_legacy_employer_management', 'created_at', 'timestamp with time zone'),
    ('public.eut_legacy_employer_management', 'source_key', 'text'),
    ('public.eut_legacy_employer_management', 'updated_at', 'timestamp with time zone'),
    ('public.eut_legacy_employer_management', 'updated_by', 'uuid'),
    ('public.eut_legacy_employer_management', 'wp_post_id', 'bigint'),
    ('public.eut_legacy_employer_management', 'admin_notes', 'text'),
    ('public.eut_legacy_employer_management', 'record_state', 'text'),
    ('public.eut_legacy_employer_management', 'corrected_name', 'text'),
    ('eut_moderation.blocked_accounts', 'user_id', 'uuid'),
    ('eut_moderation.blocked_phones', 'phone_digits', 'text'),
    ('eut_moderation.imported_user_registry', 'id', 'uuid'),
    ('eut_moderation.imported_user_registry', 'ddd', 'text'),
    ('eut_moderation.imported_user_registry', 'role', 'text'),
    ('eut_moderation.imported_user_registry', 'source_id', 'text'),
    ('eut_moderation.imported_user_registry', 'created_at', 'timestamp with time zone'),
    ('eut_moderation.imported_user_registry', 'phone_e164', 'text'),
    ('eut_moderation.imported_user_registry', 'role_basis', 'text'),
    ('eut_moderation.imported_user_registry', 'updated_at', 'timestamp with time zone'),
    ('eut_moderation.imported_user_registry', 'declared_uf', 'text'),
    ('eut_moderation.imported_user_registry', 'admin_active', 'boolean'),
    ('eut_moderation.imported_user_registry', 'audit_reason', 'text'),
    ('eut_moderation.imported_user_registry', 'display_name', 'text'),
    ('eut_moderation.imported_user_registry', 'region_approx', 'text'),
    ('eut_moderation.imported_user_registry', 'import_sources', 'text[]'),
    ('eut_moderation.imported_user_registry', 'blocked_on_import', 'boolean'),
    ('eut_moderation.imported_user_registry', 'linked_auth_user_id', 'uuid'),
    ('eut_moderation.imported_user_registry', 'technician_record_id', 'uuid'),
    ('eut_moderation.admin_technician_identity', 'address_uf', 'text'),
    ('eut_moderation.admin_technician_identity', 'record_key', 'text'),
    ('eut_moderation.admin_technician_identity', 'updated_at', 'timestamp with time zone'),
    ('eut_moderation.admin_technician_identity', 'updated_by', 'uuid'),
    ('eut_moderation.admin_technician_identity', 'address_city', 'text'),
    ('eut_moderation.admin_technician_identity', 'contact_email', 'text'),
    ('eut_moderation.admin_technician_identity', 'address_number', 'text'),
    ('eut_moderation.admin_technician_identity', 'address_street', 'text'),
    ('eut_moderation.admin_technician_identity', 'address_complement', 'text'),
    ('eut_moderation.admin_technician_identity', 'address_postal_code', 'text'),
    ('eut_moderation.admin_technician_identity', 'address_neighborhood', 'text'),
    ('eut_moderation.admin_technician_records', 'id', 'uuid'),
    ('eut_moderation.admin_technician_records', 'ddd', 'text'),
    ('eut_moderation.admin_technician_records', 'origin', 'text'),
    ('eut_moderation.admin_technician_records', 'is_demo', 'boolean'),
    ('eut_moderation.admin_technician_records', 'source_id', 'text'),
    ('eut_moderation.admin_technician_records', 'created_at', 'timestamp with time zone'),
    ('eut_moderation.admin_technician_records', 'updated_at', 'timestamp with time zone'),
    ('eut_moderation.admin_technician_records', 'archived_at', 'timestamp with time zone'),
    ('eut_moderation.admin_technician_records', 'declared_uf', 'text'),
    ('eut_moderation.admin_technician_records', 'admin_active', 'boolean'),
    ('eut_moderation.admin_technician_records', 'city_ibge_id', 'integer'),
    ('eut_moderation.admin_technician_records', 'display_name', 'text'),
    ('eut_moderation.admin_technician_records', 'region_approx', 'text'),
    ('eut_moderation.admin_technician_records', 'service_slugs', 'text[]'),
    ('eut_moderation.admin_technician_records', 'category_slugs', 'text[]'),
    ('eut_moderation.admin_technician_records', 'coverage_notes', 'text'),
    ('eut_moderation.admin_technician_records', 'covers_entire_uf', 'boolean'),
    ('eut_moderation.admin_technician_records', 'service_modalities', 'text[]'),
    ('eut_moderation.admin_technician_records', 'portal_technician_id', 'uuid'),
    ('eut_moderation.admin_technician_record_contacts', 'record_id', 'uuid'),
    ('eut_moderation.admin_technician_record_contacts', 'phone_e164', 'text'),
    ('eut_moderation.admin_technician_record_contacts', 'updated_at', 'timestamp with time zone'),
    ('eut_moderation.admin_technician_record_contacts', 'contact_suspended', 'boolean'),
    ('eut_migration.legacy_accounts', 'wp_email', 'text'),
    ('eut_migration.legacy_accounts', 'auth_user_id', 'uuid'),
    ('eut_migration.legacy_accounts', 'wp_user_id', 'bigint'),
    ('eut_migration.legacy_directory', 'contact_email', 'text'),
    ('eut_migration.legacy_directory', 'contact_phone', 'text'),
    ('eut_migration.legacy_directory', 'wp_post_id', 'bigint'),
    ('eut_migration.legacy_directory', 'wp_user_id', 'bigint'),
    ('eut_migration.legacy_directory', 'source_key', 'text')
), existing_relations AS (
  SELECT DISTINCT relation, pg_catalog.to_regclass(relation) AS oid FROM required_columns
), checks AS (
  SELECT 'relation:' || relation AS check_name,
    COALESCE(c.relrowsecurity, false) AS ok
  FROM existing_relations r LEFT JOIN pg_catalog.pg_class c ON c.oid=r.oid
  UNION ALL
  SELECT 'column:' || r.relation || '.' || r.column_name,
    EXISTS (SELECT 1 FROM pg_catalog.pg_attribute a
      WHERE a.attrelid=pg_catalog.to_regclass(r.relation) AND a.attname=r.column_name
        AND a.attnum>0 AND NOT a.attisdropped
        AND pg_catalog.format_type(a.atttypid,a.atttypmod)=r.column_type)
  FROM required_columns r
  UNION ALL
  SELECT 'indexes-valid:' || r.relation, r.oid IS NOT NULL AND NOT EXISTS
    (SELECT 1 FROM pg_catalog.pg_index i WHERE i.indrelid=r.oid AND NOT (i.indisvalid AND i.indisready))
  FROM existing_relations r
  UNION ALL
  SELECT 'private-source-grants:' || r.relation,
    COALESCE(NOT (
      pg_catalog.has_table_privilege('anon',r.oid,'SELECT,INSERT,UPDATE,DELETE')
      OR pg_catalog.has_table_privilege('authenticated',r.oid,'SELECT,INSERT,UPDATE,DELETE')
    ),false)
  FROM existing_relations r
  WHERE r.relation LIKE 'eut_moderation.%' OR r.relation LIKE 'eut_migration.%'
    OR r.relation IN ('auth.users','auth.sessions','public.eut_technician_private_contacts')
  UNION ALL
  SELECT 'absent:' || name, pg_catalog.to_regclass(name) IS NULL
  FROM (VALUES ('eut_moderation.admin_client_records'),('eut_moderation.admin_client_record_commands'),
    ('eut_moderation.admin_client_link_proofs'),('eut_moderation.admin_client_record_links')) a(name)
  UNION ALL
  SELECT 'no-partial-A1-functions', NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace
    WHERE (n.nspname='public' AND (p.proname LIKE 'eut_admin_client_record_%'
      OR p.proname LIKE 'eut_admin_client_link_%' OR p.proname='eut_client_link_proof_accept'))
    OR (n.nspname='eut_moderation' AND (p.proname LIKE 'client_record_%'
      OR p.proname LIKE 'client_link_%' OR p.proname LIKE 'assert_client_%')))
  UNION ALL
  SELECT 'unified-v1.2-exact', EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc p
    WHERE p.oid=pg_catalog.to_regprocedure('public.eut_admin_users_unified_360(text,text,text,integer,text,text)')
      AND pg_catalog.md5(p.prosrc)='dcc84f415eb99c8778a696626790fef4'
      AND p.prosecdef AND p.provolatile='s' AND p.prokind='f'
      AND p.prorettype='jsonb'::regtype AND p.proconfig=ARRAY['search_path=pg_catalog']::text[]
      AND p.proargnames=ARRAY['_search','_state','_role','_limit','_after_name','_after_key']::text[]
      AND p.pronargdefaults=6
      AND pg_catalog.pg_get_expr(p.proargdefaults,0)=$defaults$''::text, 'todos'::text, 'todos'::text, 50, NULL::text, NULL::text$defaults$
      AND pg_catalog.pg_get_userbyid(p.proowner)='postgres'
      AND NOT pg_catalog.has_function_privilege('anon',p.oid,'EXECUTE')
      AND pg_catalog.has_function_privilege('authenticated',p.oid,'EXECUTE'))
  UNION ALL
  SELECT 'guard:' || f.signature, EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc p WHERE p.oid=pg_catalog.to_regprocedure(f.signature)
      AND pg_catalog.md5(p.prosrc)=f.body_md5 AND p.prosecdef
      AND p.prorettype='boolean'::regtype AND pg_catalog.pg_get_userbyid(p.proowner)='postgres'
      AND NOT pg_catalog.has_function_privilege('anon',p.oid,'EXECUTE')
      AND pg_catalog.has_function_privilege('authenticated',p.oid,'EXECUTE'))
  FROM (VALUES ('public.has_role(uuid,public.app_role)','9611bbd6cb1b15dc16e8b3056cd22c4d'),
    ('public.eut_account_operational()','d347337cb2a9359fb3ac3fe0a85ce52e')) f(signature,body_md5)
  UNION ALL
  SELECT 'audit-constraint-original', EXISTS (SELECT 1 FROM pg_catalog.pg_constraint c
    WHERE c.conrelid=pg_catalog.to_regclass('public.eut_admin_management_log')
    AND c.conname='eut_admin_management_log_target_type_check'
    AND pg_catalog.pg_get_constraintdef(c.oid)=
      'CHECK ((target_type = ANY (ARRAY[''technician''::text, ''legacy_review''::text, ''account''::text])))')
  UNION ALL
  SELECT 'audit-no-extra-trigger', NOT EXISTS (SELECT 1 FROM pg_catalog.pg_trigger t
    WHERE t.tgrelid=pg_catalog.to_regclass('public.eut_admin_management_log') AND NOT t.tgisinternal)
  UNION ALL
  SELECT 'app-role-enum', COALESCE((SELECT array_agg(e.enumlabel::text ORDER BY e.enumsortorder)
    = ARRAY['admin','tecnico','cliente'] FROM pg_catalog.pg_enum e
    WHERE e.enumtypid=pg_catalog.to_regtype('public.app_role')),false)
  UNION ALL
  SELECT 'required-functions:' || signature, pg_catalog.to_regprocedure(signature) IS NOT NULL
  FROM (VALUES ('auth.uid()'),('auth.jwt()'),('pg_catalog.gen_random_uuid()'),
    ('pg_catalog.sha256(bytea)')) f(signature)
)
SELECT count(*) AS checks, count(*) FILTER (WHERE ok IS TRUE) AS passed,
  COALESCE(jsonb_agg(check_name ORDER BY check_name) FILTER (WHERE ok IS NOT TRUE),'[]'::jsonb) AS failures,
  CASE WHEN bool_and(ok IS TRUE) THEN 'METADATA_PASS_ONLY' ELSE 'BLOCKED' END AS result
FROM checks;
