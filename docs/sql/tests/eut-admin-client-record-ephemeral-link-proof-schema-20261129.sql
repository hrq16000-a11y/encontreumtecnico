-- A1.5 SUPPLEMENTAL AUTH FIXTURE. Never execute against hosted Supabase.
DO $f$
BEGIN
  IF current_database()<>'eut_fixture' OR current_user<>'eut_fixture'
     OR to_regclass('eut_moderation.admin_client_records') IS NULL
     OR to_regclass('auth.sessions') IS NOT NULL
  THEN RAISE EXCEPTION 'A1.5 fixture guard rejected execution'; END IF;
END $f$;
ALTER TABLE auth.users ADD COLUMN is_anonymous boolean NOT NULL DEFAULT false;
CREATE TABLE auth.sessions(id uuid PRIMARY KEY,user_id uuid NOT NULL REFERENCES auth.users(id),not_after timestamptz);
-- Simulates claims already validated at the gateway. This is not a JWT or GoTrue integration test.
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $f$
  SELECT coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb);
$f$;
REVOKE ALL ON TABLE auth.sessions FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION auth.jwt() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION auth.jwt() TO authenticated;
INSERT INTO auth.users(id,email,email_confirmed_at,is_anonymous) VALUES
  ('00000000-0000-4000-8000-000000000011','fixture-second-client@example.invalid',now(),false),
  ('00000000-0000-4000-8000-000000000012','fixture-unconfirmed@example.invalid',NULL,false),
  ('00000000-0000-4000-8000-000000000013','fixture-anonymous@example.invalid',now(),true),
  ('00000000-0000-4000-8000-000000000014','fixture-dualrole@example.invalid',now(),false);
INSERT INTO public.user_roles VALUES
  ('00000000-0000-4000-8000-000000000011','cliente'),
  ('00000000-0000-4000-8000-000000000012','cliente'),
  ('00000000-0000-4000-8000-000000000013','cliente'),
  ('00000000-0000-4000-8000-000000000014','cliente'),
  ('00000000-0000-4000-8000-000000000014','tecnico');
INSERT INTO auth.sessions(id,user_id,not_after) VALUES
 ('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001',now()+interval '1 day'),
 ('10000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000002',now()+interval '1 day'),
 ('10000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000011',now()+interval '1 day'),
 ('10000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000002',now()-interval '1 day');
