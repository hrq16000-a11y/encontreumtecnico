-- H4B, additive only: reviewed SQL for the dedicated EUT project.
-- No data, grants, RLS policies, triggers or existing constraints are rewritten.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
LOCK TABLE public.contact_messages IN ACCESS EXCLUSIVE MODE;
DO $guard$
BEGIN
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.contact_messages'::regclass)
     OR NOT EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid = 'public.contact_messages'::regclass
                   AND attname = 'email' AND attnotnull AND NOT attisdropped AND atttypid = 'text'::regtype)
     OR EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid = 'public.contact_messages'::regclass
                 AND attname = 'whatsapp_e164' AND NOT attisdropped)
     OR NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.contact_messages'::regclass
                    AND conname = 'contact_messages_email_check' AND convalidated
                    AND pg_get_constraintdef(oid) = 'CHECK (((char_length(email) >= 5) AND (char_length(email) <= 255)))')
     OR (SELECT count(*) FROM pg_policies WHERE schemaname = 'public' AND tablename = 'contact_messages') != 3
     OR NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'contact_messages'
                   AND policyname = 'Admin reads' AND cmd = 'SELECT' AND roles = ARRAY['authenticated']::name[]
                   AND qual = 'has_role(auth.uid(), ''admin''::app_role)')
     OR NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'contact_messages'
                   AND policyname = 'Admin updates' AND cmd = 'UPDATE' AND roles = ARRAY['authenticated']::name[]
                   AND qual = 'has_role(auth.uid(), ''admin''::app_role)' AND with_check = qual)
     OR NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'contact_messages'
                   AND policyname = 'Anyone sends' AND cmd = 'INSERT' AND roles = ARRAY['anon', 'authenticated']::name[]
                   AND with_check = '(status = ''nova''::text)')
  THEN RAISE EXCEPTION 'H4B schema/policy drift; no changes made'; END IF;
  IF EXISTS (SELECT 1 FROM public.contact_messages
             WHERE email IS NULL OR email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$')
  THEN RAISE EXCEPTION 'H4B historical contact data needs review; no changes made'; END IF;
END
$guard$;
ALTER TABLE public.contact_messages
  ADD COLUMN whatsapp_e164 text,
  ALTER COLUMN email DROP NOT NULL,
  ADD CONSTRAINT contact_messages_whatsapp_e164_check
    CHECK (whatsapp_e164 IS NULL OR whatsapp_e164 ~ '^[+]55[1-9]{2}[2-9][0-9]{7,8}$'),
  ADD CONSTRAINT contact_messages_email_format_check
    CHECK (email IS NULL OR email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
  ADD CONSTRAINT contact_messages_contact_channel_check
    CHECK (email IS NOT NULL OR whatsapp_e164 IS NOT NULL);
COMMIT;
