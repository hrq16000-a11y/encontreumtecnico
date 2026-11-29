-- DISPOSABLE Supabase CLI ONLY. Application schema is a reduced fixture derived from
-- docs/sql/tests/eut-admin-crud-ephemeral-schema-20261111.sql and A1.2/A1.3 fixture schemas.
-- Keep real auth.users, auth.sessions, auth.uid(), auth.jwt(), GoTrue, and PostgREST intact.
-- The workflow explicitly pins PGHOST=127.0.0.1, PGPORT=54322 and sets a local guard.
DO $guard$
BEGIN
  IF current_database()<>'postgres' OR current_user<>'postgres'
    OR current_setting('eut.qa_a18',true) IS DISTINCT FROM 'local-disposable'
    OR to_regclass('auth.users') IS NULL OR to_regclass('auth.sessions') IS NULL
    OR to_regprocedure('auth.uid()') IS NULL OR to_regprocedure('auth.jwt()') IS NULL
    OR to_regnamespace('eut_moderation') IS NOT NULL OR to_regnamespace('eut_migration') IS NOT NULL
    OR to_regclass('public.user_roles') IS NOT NULL
    OR EXISTS (SELECT 1 FROM auth.users)
  THEN RAISE EXCEPTION 'Refusing A1.8 fixture outside fresh local Supabase'; END IF;
END $guard$;
CREATE SCHEMA eut_moderation;
CREATE TYPE public.app_role AS ENUM ('admin','cliente','tecnico');
CREATE TYPE public.approval_status AS ENUM ('pendente','aprovado','suspenso','rejeitado');

CREATE TABLE public.user_roles (
  user_id uuid NOT NULL REFERENCES auth.users(id),
  role public.app_role NOT NULL, PRIMARY KEY(user_id,role)
);
CREATE OR REPLACE FUNCTION public.has_role(_uid uuid,_role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='pg_catalog'
AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id=_uid AND r.role=_role); $$;

CREATE TABLE public.eut_ibge_municipalities (id integer PRIMARY KEY,name text NOT NULL,uf text NOT NULL);
CREATE TABLE public.eut_service_categories (slug text PRIMARY KEY,active boolean NOT NULL);
CREATE TABLE public.eut_service_types (slug text PRIMARY KEY,category_slug text NOT NULL REFERENCES public.eut_service_categories(slug),active boolean NOT NULL);
-- WordPress migration provenance is a review source, not a login account.
CREATE TABLE public.legacy_review_profiles (
  source_key text NOT NULL,
  wp_post_id integer NOT NULL,
  kind text NOT NULL,
  demo_candidate boolean NOT NULL DEFAULT false,
  PRIMARY KEY(source_key,wp_post_id)
);
CREATE TABLE public.technicians (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id),
  display_name text NOT NULL,
  city text NOT NULL,
  state_uf text,
  neighborhood text,
  specialties text[] NOT NULL DEFAULT '{}',
  service_slugs text[] NOT NULL DEFAULT '{}',
  coverage_city_ids integer[] NOT NULL DEFAULT '{}',
  service_radius_km integer,
  status public.approval_status NOT NULL DEFAULT 'pendente',
  reviewed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT coverage_max_five CHECK (cardinality(coverage_city_ids)<=5),
  CONSTRAINT service_max_sixty_four CHECK (cardinality(service_slugs)<=64)
);
CREATE TABLE public.eut_technician_private_contacts (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id),
  phone_e164 text NOT NULL CHECK (phone_e164 ~ '^[+]55[1-9]{2}[2-9][0-9]{7,8}$'),
  allow_paid_contact boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE eut_moderation.blocked_accounts (user_id uuid PRIMARY KEY,reason_internal text NOT NULL);
CREATE TABLE eut_moderation.blocked_phones (phone_digits text PRIMARY KEY,reason_internal text NOT NULL);
CREATE TABLE public.eut_admin_management_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id uuid NOT NULL,
  target_type text NOT NULL,
  target_key text NOT NULL,
  action text NOT NULL,
  reason text NOT NULL,
  before_state jsonb NOT NULL,
  after_state jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Simulate only the relevant existing production triggers, whose definitions
-- were inspected READ-ONLY; never substitute fixtures for staging validation.
CREATE OR REPLACE FUNCTION public.fixture_technician_guard()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE canonical text; base_id integer;
BEGIN
  IF NEW.status='aprovado' THEN
    SELECT id,name INTO base_id,canonical FROM public.eut_ibge_municipalities
      WHERE lower(name)=lower(NEW.city) AND uf=NEW.state_uf LIMIT 1;
    IF base_id IS NULL THEN RAISE EXCEPTION 'Cidade IBGE não encontrada'; END IF;
    NEW.city:=canonical;
    IF TG_OP='UPDATE' AND (OLD.city IS DISTINCT FROM NEW.city OR
                           OLD.state_uf IS DISTINCT FROM NEW.state_uf) THEN
      NEW.coverage_city_ids:='{}'::integer[];
      NEW.service_radius_km:=NULL;
    END IF;
    IF cardinality(NEW.coverage_city_ids)>0 THEN
      IF base_id<>ALL(NEW.coverage_city_ids) THEN
        RAISE EXCEPTION 'Cidade-base obrigatória'; END IF;
      IF (SELECT count(DISTINCT id) FROM public.eut_ibge_municipalities
         WHERE id=ANY(NEW.coverage_city_ids))<>cardinality(NEW.coverage_city_ids) THEN
        RAISE EXCEPTION 'Cidades inválidas'; END IF;
    END IF;
  ELSIF cardinality(NEW.coverage_city_ids)>0 THEN
    RAISE EXCEPTION 'Cobertura só para aprovados';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER fixture_guard
  BEFORE INSERT OR UPDATE OF city,state_uf,status,coverage_city_ids ON public.technicians
  FOR EACH ROW EXECUTE FUNCTION public.fixture_technician_guard();

CREATE OR REPLACE FUNCTION public.fixture_tech_services_guard()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM unnest(NEW.service_slugs) x
    LEFT JOIN public.eut_service_types s ON s.slug=x AND s.active
    LEFT JOIN public.eut_service_categories c ON c.slug=s.category_slug AND c.active
    WHERE s.slug IS NULL OR c.slug IS NULL OR NOT s.category_slug=ANY(NEW.specialties)) THEN
    RAISE EXCEPTION 'Serviços inválidos'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER fixture_services BEFORE INSERT OR UPDATE OF specialties,service_slugs
ON public.technicians FOR EACH ROW EXECUTE FUNCTION public.fixture_tech_services_guard();

CREATE OR REPLACE FUNCTION public.fixture_phone_ban_guard()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM eut_moderation.blocked_accounts b WHERE b.user_id=NEW.user_id)
    OR EXISTS (SELECT 1 FROM eut_moderation.blocked_phones b
      WHERE b.phone_digits=regexp_replace(NEW.phone_e164,'[^0-9]','','g')) THEN
    IF TG_OP='UPDATE' AND NEW.phone_e164 IS NOT DISTINCT FROM OLD.phone_e164
      AND NEW.allow_paid_contact=false THEN RETURN NEW; END IF;
    RAISE EXCEPTION 'Bloqueio de conta/telefone' USING ERRCODE='P0001';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER fixture_phone_restrict
BEFORE INSERT OR UPDATE OF phone_e164,allow_paid_contact ON public.eut_technician_private_contacts
FOR EACH ROW EXECUTE FUNCTION public.fixture_phone_ban_guard();

CREATE OR REPLACE FUNCTION public.fixture_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at:=clock_timestamp(); RETURN NEW; END $$;
CREATE TRIGGER fixture_updated BEFORE UPDATE ON public.technicians
FOR EACH ROW EXECUTE FUNCTION public.fixture_updated_at();


INSERT INTO public.eut_ibge_municipalities VALUES
  (4125506,'São José dos Pinhais','PR'),(4106902,'Curitiba','PR'),(1200203,'Cruzeiro do Sul','AC');
INSERT INTO public.eut_service_categories VALUES ('computadores',true);
INSERT INTO public.eut_service_types VALUES ('manutencao-pc','computadores',true);
ALTER TABLE public.eut_admin_management_log ADD CONSTRAINT eut_admin_management_log_target_type_check
  CHECK (target_type = ANY (ARRAY['technician'::text,'legacy_review'::text,'account'::text]));
CREATE SCHEMA eut_migration;
CREATE TABLE eut_moderation.imported_user_registry(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),phone_e164 text NOT NULL UNIQUE);
CREATE TABLE eut_moderation.admin_technician_record_contacts(record_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),phone_e164 text NOT NULL);
CREATE TABLE eut_moderation.admin_technician_identity(record_key text PRIMARY KEY,contact_email text);
CREATE TABLE eut_migration.legacy_accounts(wp_email text);
CREATE TABLE eut_migration.legacy_directory(contact_email text,contact_phone text);
INSERT INTO eut_moderation.imported_user_registry(phone_e164) VALUES('+5541999890003');
INSERT INTO eut_moderation.admin_technician_record_contacts(phone_e164) VALUES('+5541999890004');
INSERT INTO eut_moderation.admin_technician_identity VALUES('registry:fixture','professional@example.invalid');
INSERT INTO eut_migration.legacy_accounts VALUES('legacy-account@example.invalid');
INSERT INTO eut_migration.legacy_directory VALUES('legacy-profile@example.invalid','(41) 99989-0005');
CREATE FUNCTION public.eut_account_operational() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='pg_catalog'
AS $f$
 SELECT auth.uid() IS NOT NULL
  AND NOT EXISTS(SELECT 1 FROM eut_moderation.blocked_accounts b WHERE b.user_id=auth.uid())
  AND NOT EXISTS(SELECT 1 FROM public.eut_technician_private_contacts c
      JOIN eut_moderation.blocked_phones b
        ON b.phone_digits=regexp_replace(coalesce(c.phone_e164,''),'[^0-9]','','g')
      WHERE c.user_id=auth.uid());
$f$;
REVOKE ALL ON FUNCTION public.eut_account_operational() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.eut_account_operational() TO authenticated;
REVOKE ALL ON ALL TABLES IN SCHEMA eut_moderation,eut_migration FROM PUBLIC,anon,authenticated;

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

-- Local-only catalog and role reads used by the actual component harness.
ALTER TABLE public.eut_ibge_municipalities ADD COLUMN latitude double precision, ADD COLUMN longitude double precision;
UPDATE public.eut_ibge_municipalities SET latitude=-25.53,longitude=-49.20;
REVOKE ALL ON ALL TABLES IN SCHEMA public,eut_moderation,eut_migration FROM PUBLIC,anon,authenticated;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_read_own_role ON public.user_roles FOR SELECT TO authenticated USING (user_id=auth.uid());
GRANT USAGE ON SCHEMA public TO anon,authenticated;
GRANT SELECT ON public.user_roles TO authenticated;
GRANT SELECT ON public.eut_ibge_municipalities TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(uuid,public.app_role) TO authenticated;
