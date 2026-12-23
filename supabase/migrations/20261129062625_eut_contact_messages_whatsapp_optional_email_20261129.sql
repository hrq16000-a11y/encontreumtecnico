-- PROPOSTA: aplicar APENAS após autorização explícita, backup e homologação isolada.
-- Expansão compatível: não alterar registros, permissões, funções, status ou RLS.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
DO $guard$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid = 'public.contact_messages'::regclass AND relrowsecurity)
    OR NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='contact_messages' AND column_name='email' AND is_nullable='NO' AND data_type='text')
    OR EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='contact_messages' AND column_name='whatsapp_e164')
    OR NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='contact_messages' AND policyname='Admin reads' AND cmd='SELECT' AND roles=ARRAY['authenticated']::name[])
    OR NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='contact_messages' AND policyname='Anyone sends' AND cmd='INSERT')
  THEN RAISE EXCEPTION 'Contrato atual divergente; interromper e revisar'; END IF;
  IF EXISTS (SELECT 1 FROM public.contact_messages WHERE email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$')
  THEN RAISE EXCEPTION 'E-mail histórico fora do contrato; não alterar dados automaticamente'; END IF;
END $guard$;
ALTER TABLE public.contact_messages
  ALTER COLUMN email DROP NOT NULL,
  ADD COLUMN whatsapp_e164 text,
  ADD CONSTRAINT contact_messages_whatsapp_format_check CHECK (
    whatsapp_e164 IS NULL OR whatsapp_e164 ~ '^[+]55[1-9]{2}[2-9][0-9]{7,8}$'
  ),
  ADD CONSTRAINT contact_messages_email_format_check CHECK (
    email IS NULL OR email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
  ),
  ADD CONSTRAINT contact_messages_return_channel_check CHECK (
    email IS NOT NULL OR whatsapp_e164 IS NOT NULL
  );
-- A constraint antiga de comprimento do email permanece; NULL passa nessa CHECK e o
-- novo contrato impede ausência simultânea de ambos os canais. Nenhum backfill.
COMMIT;
