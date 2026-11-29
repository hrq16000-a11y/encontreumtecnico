-- Local-only fixture: assert the versioned schema and seed only synthetic taxonomy rows.
-- Do not recreate legacy queues, technicians columns or canonical catalog tables.
\set ON_ERROR_STOP on
BEGIN;
DO $profile_bootstrap$
BEGIN
  IF to_regclass('eut_migration.legacy_accounts') IS NULL
     OR to_regclass('eut_migration.account_activation_queue') IS NULL
     OR to_regclass('public.eut_service_categories') IS NULL
     OR to_regclass('public.eut_service_types') IS NULL THEN
    RAISE EXCEPTION 'Versioned legacy/account/catalog schema incomplete';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='technicians' AND column_name='state_uf')
     OR NOT EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='technicians' AND column_name='neighborhood')
     OR NOT EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='technicians' AND column_name='service_slugs')
     OR NOT EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='technicians' AND column_name='public_slug') THEN
    RAISE EXCEPTION 'Versioned technician profile columns incomplete';
  END IF;
END
$profile_bootstrap$;

-- Test-only categories and services. Existing canonical rows are never overwritten.
INSERT INTO public.eut_service_categories(slug,label,active)
VALUES ('informatica','Informática',true),('redes','Redes',true)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO public.eut_service_types(slug,category_slug,label,active)
VALUES ('formatacao','informatica','Formatação',true),('wifi','redes','Wi-Fi',true)
ON CONFLICT (slug) DO NOTHING;
COMMIT;
