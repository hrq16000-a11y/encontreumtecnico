BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
LOCK TABLE public.contact_messages IN SHARE MODE;
DO $guard$ BEGIN
 IF to_regclass('eut_migration.contact_messages_before_whatsapp_20261129') IS NOT NULL OR has_schema_privilege('anon','eut_migration','USAGE') OR has_schema_privilege('authenticated','eut_migration','USAGE') OR has_schema_privilege('service_role','eut_migration','USAGE') THEN RAISE EXCEPTION 'Private snapshot guard did not match'; END IF;
END $guard$;
CREATE TABLE eut_migration.contact_messages_before_whatsapp_20261129 AS SELECT * FROM public.contact_messages;
ALTER TABLE eut_migration.contact_messages_before_whatsapp_20261129 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE eut_migration.contact_messages_before_whatsapp_20261129 FROM PUBLIC, anon, authenticated, service_role;
DO $verify$ BEGIN
 IF has_table_privilege('anon','eut_migration.contact_messages_before_whatsapp_20261129','SELECT') OR has_table_privilege('authenticated','eut_migration.contact_messages_before_whatsapp_20261129','SELECT') OR has_table_privilege('service_role','eut_migration.contact_messages_before_whatsapp_20261129','SELECT') OR EXISTS (SELECT * FROM public.contact_messages EXCEPT ALL SELECT * FROM eut_migration.contact_messages_before_whatsapp_20261129) OR EXISTS (SELECT * FROM eut_migration.contact_messages_before_whatsapp_20261129 EXCEPT ALL SELECT * FROM public.contact_messages) THEN RAISE EXCEPTION 'Snapshot verification failed'; END IF;
END $verify$;
COMMIT;
