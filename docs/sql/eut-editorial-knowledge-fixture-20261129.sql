-- DISPOSABLE PostgreSQL test only. No data, tokens, or identity from EUT.
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE SCHEMA auth;
CREATE TYPE public.app_role AS ENUM ('admin','cliente','tecnico');
CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,email_confirmed_at timestamptz);
CREATE TABLE public.user_roles(user_id uuid NOT NULL,role public.app_role NOT NULL,PRIMARY KEY(user_id,role));
CREATE TABLE public.eut_service_categories(slug text PRIMARY KEY);
INSERT INTO public.eut_service_categories VALUES ('computadores');
INSERT INTO auth.users VALUES
  ('00000000-0000-4000-8000-000000000001','admin@example.invalid',now()),
  ('00000000-0000-4000-8000-000000000002','unconfirmed@example.invalid',NULL),
  ('00000000-0000-4000-8000-000000000003','customer@example.invalid',now());
INSERT INTO public.user_roles VALUES
  ('00000000-0000-4000-8000-000000000001','admin'),
  ('00000000-0000-4000-8000-000000000002','admin'),
  ('00000000-0000-4000-8000-000000000003','cliente');
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid;
$$;
CREATE FUNCTION public.has_role(_user_id uuid,_role public.app_role) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=_user_id AND r.role=_role);
$$;
GRANT USAGE ON SCHEMA auth TO anon,authenticated,service_role;
-- Simulate legacy automatic grants on new public RPCs, ensuring candidate revokes them.
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon,authenticated,service_role;
