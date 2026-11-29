-- Supplemental fixture ONLY after eut-admin-crud-ephemeral-schema-20261111.sql.
-- Synthetic reduced schema; never run on Supabase or an existing application DB.
DO $f$
BEGIN
  IF current_database()<>'eut_fixture' OR current_user<>'eut_fixture'
     OR to_regclass('public.eut_admin_management_log') IS NULL
     OR to_regclass('eut_moderation.admin_client_records') IS NOT NULL
     OR to_regnamespace('eut_migration') IS NOT NULL
  THEN RAISE EXCEPTION 'Fixture database guard rejected execution'; END IF;
END $f$;
ALTER TABLE auth.users ADD COLUMN email varchar(255), ADD COLUMN phone text,
  ADD COLUMN banned_until timestamptz, ADD COLUMN deleted_at timestamptz;
UPDATE auth.users SET email='fixture-admin@example.invalid' WHERE id='00000000-0000-4000-8000-000000000001';
UPDATE auth.users SET email='existing-client@example.invalid',phone='5541999890001' WHERE id='00000000-0000-4000-8000-000000000002';
INSERT INTO auth.users(id,email_confirmed_at,banned_until,deleted_at) VALUES
 ('00000000-0000-4000-8000-000000000006',now(),NULL,NULL),
 ('00000000-0000-4000-8000-000000000007',now(),now()+interval '1 day',NULL),
 ('00000000-0000-4000-8000-000000000008',now(),NULL,now()),
 ('00000000-0000-4000-8000-000000000009',now(),NULL,NULL);
INSERT INTO public.user_roles VALUES
 ('00000000-0000-4000-8000-000000000006','admin'),
 ('00000000-0000-4000-8000-000000000007','admin'),
 ('00000000-0000-4000-8000-000000000008','admin'),
 ('00000000-0000-4000-8000-000000000009','admin');
INSERT INTO eut_moderation.blocked_accounts VALUES('00000000-0000-4000-8000-000000000006','Fixture blocked actor');
INSERT INTO eut_moderation.blocked_phones VALUES('5541999890002','Fixture restricted phone');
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
