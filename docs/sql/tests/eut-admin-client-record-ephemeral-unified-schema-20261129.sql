-- Synthetic-only extension of the existing A1.2 fixture for the full v1.2 query.
DO $fixture$
BEGIN
  IF current_database()<>'eut_fixture' OR current_user<>'eut_fixture'
    OR to_regclass('eut_moderation.admin_client_records') IS NULL
    OR to_regprocedure('public.eut_admin_users_unified_360(text,text,text,integer,text,text)') IS NOT NULL
  THEN RAISE EXCEPTION 'Fixture database guard rejected A1.3'; END IF;
END $fixture$;
ALTER TABLE auth.users ADD COLUMN raw_user_meta_data jsonb DEFAULT '{}',
  ADD COLUMN created_at timestamptz DEFAULT now();
CREATE TABLE public.profiles(id uuid PRIMARY KEY, full_name text, updated_at timestamptz);
ALTER TABLE public.technicians ADD COLUMN region text;
ALTER TABLE public.legacy_review_profiles ADD COLUMN title text, ADD COLUMN location1 text,
  ADD COLUMN location2 text, ADD COLUMN location3 text, ADD COLUMN specialty_title text,
  ADD COLUMN imported_at timestamptz DEFAULT now();
UPDATE public.legacy_review_profiles SET title='Acervo sintético '||wp_post_id;
CREATE TABLE public.eut_legacy_profile_management(source_key text,wp_post_id bigint,
  corrected_name text,record_state text,updated_at timestamptz);
CREATE TABLE public.eut_legacy_employer_management(source_key text,wp_post_id bigint,
  corrected_name text,record_state text,updated_at timestamptz);
CREATE TABLE eut_moderation.admin_technician_records (
  id uuid PRIMARY KEY, portal_technician_id uuid, display_name text NOT NULL,
  city_ibge_id integer, admin_active boolean DEFAULT true, archived_at timestamptz,
  region_approx text, ddd text, category_slugs text[] DEFAULT '{}',
  service_slugs text[] DEFAULT '{}', origin text, source_id text, is_demo boolean DEFAULT false,
  created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now()
);
ALTER TABLE eut_moderation.admin_technician_record_contacts ADD COLUMN contact_suspended boolean DEFAULT false;
ALTER TABLE eut_moderation.admin_technician_identity ADD COLUMN address_postal_code text,
  ADD COLUMN address_street text, ADD COLUMN address_number text, ADD COLUMN address_complement text,
  ADD COLUMN address_neighborhood text, ADD COLUMN address_city text, ADD COLUMN address_uf text;
ALTER TABLE eut_moderation.imported_user_registry ADD COLUMN linked_auth_user_id uuid,
  ADD COLUMN technician_record_id uuid, ADD COLUMN source_id text, ADD COLUMN display_name text DEFAULT 'Importado sintético',
  ADD COLUMN role text DEFAULT 'tecnico', ADD COLUMN role_basis text, ADD COLUMN ddd text,
  ADD COLUMN region_approx text, ADD COLUMN declared_uf text, ADD COLUMN import_sources text[],
  ADD COLUMN admin_active boolean DEFAULT true, ADD COLUMN blocked_on_import boolean DEFAULT false,
  ADD COLUMN created_at timestamptz DEFAULT now(), ADD COLUMN updated_at timestamptz DEFAULT now();
ALTER TABLE eut_migration.legacy_accounts ADD COLUMN source_key text DEFAULT 'wordpress_20261108',
  ADD COLUMN wp_user_id bigint DEFAULT 5001, ADD COLUMN auth_user_id uuid,
  ADD COLUMN display_name text DEFAULT 'Conta legada sintética', ADD COLUMN wp_login text,
  ADD COLUMN roles text[] DEFAULT ARRAY['cliente']::text[], ADD COLUMN claim_status text,
  ADD COLUMN imported_at timestamptz DEFAULT now();
ALTER TABLE eut_migration.legacy_directory ADD COLUMN source_key text DEFAULT 'wordpress_20261108',
  ADD COLUMN wp_user_id bigint, ADD COLUMN wp_post_id bigint DEFAULT 5002,
  ADD COLUMN kind text DEFAULT 'employer', ADD COLUMN title text,
  ADD COLUMN specialty_title text, ADD COLUMN location1 text, ADD COLUMN location2 text, ADD COLUMN location3 text,
  ADD COLUMN source_status text, ADD COLUMN review_status text;
INSERT INTO eut_moderation.admin_technician_records(id,display_name,origin,source_id)
  VALUES('22222222-2222-4222-8222-222222222222','Registro técnico sintético','manual','fixture-a13');
REVOKE ALL ON ALL TABLES IN SCHEMA public,eut_moderation,eut_migration,auth FROM PUBLIC,anon,authenticated;
-- Install the exact source-controlled v1.2 query separately in the same fixture.
