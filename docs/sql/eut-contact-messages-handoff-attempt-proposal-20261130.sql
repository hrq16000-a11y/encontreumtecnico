-- STAGED PROPOSAL: authorization, recoverable backup, parity, isolated QA and
-- selective rollout are required before any production application.
-- The only source of truth remains public.contact_messages. No RLS widening.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

DO $guard$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_class
    WHERE oid = 'public.contact_messages'::regclass AND relrowsecurity)
    OR NOT EXISTS (SELECT 1 FROM information_schema.columns
      WHERE table_schema='public' AND table_name='contact_messages'
        AND column_name='id' AND data_type='uuid')
    OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies
      WHERE schemaname='public' AND tablename='contact_messages'
        AND policyname='Anyone sends' AND cmd='INSERT')
    OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies
      WHERE schemaname='public' AND tablename='contact_messages'
        AND policyname='Admin reads' AND cmd='SELECT')
    OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_policies
      WHERE schemaname='public' AND tablename='contact_messages'
        AND policyname='Admin updates' AND cmd='UPDATE')
    OR EXISTS (SELECT 1 FROM information_schema.columns
      WHERE table_schema='public' AND table_name='contact_messages'
        AND column_name IN ('whatsapp_handoff_receipt_hash','whatsapp_handoff_receipt_expires_at','whatsapp_handoff_attempted_at'))
  THEN RAISE EXCEPTION 'Contrato divergente; revisar antes de aplicar'; END IF;
END $guard$;

ALTER TABLE public.contact_messages
  ADD COLUMN whatsapp_handoff_receipt_hash text,
  ADD COLUMN whatsapp_handoff_receipt_expires_at timestamptz,
  ADD COLUMN whatsapp_handoff_attempted_at timestamptz,
  ADD CONSTRAINT contact_messages_handoff_receipt_check CHECK (
    (whatsapp_handoff_receipt_hash IS NULL AND whatsapp_handoff_receipt_expires_at IS NULL AND whatsapp_handoff_attempted_at IS NULL)
    OR (whatsapp_handoff_receipt_hash IS NOT NULL AND whatsapp_handoff_receipt_hash ~ '^[a-f0-9]{64}$'
        AND whatsapp_handoff_receipt_expires_at IS NOT NULL
        AND (whatsapp_handoff_attempted_at IS NULL OR whatsapp_handoff_attempted_at <= whatsapp_handoff_receipt_expires_at))
  );

-- The public insert may provide only the hash of a random per-request receipt.
-- Server time is authoritative; clients cannot forge expiry or attempt status.
CREATE FUNCTION public.eut_contact_message_handoff_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.whatsapp_handoff_attempted_at IS NOT NULL OR NEW.whatsapp_handoff_receipt_expires_at IS NOT NULL THEN
      RAISE EXCEPTION 'Handoff metadata is server-controlled' USING ERRCODE = '42501';
    END IF;
    IF NEW.whatsapp_handoff_receipt_hash IS NOT NULL THEN
      NEW.whatsapp_handoff_receipt_expires_at := pg_catalog.statement_timestamp() + interval '45 minutes';
    END IF;
  ELSE
    IF NEW.whatsapp_handoff_receipt_hash IS DISTINCT FROM OLD.whatsapp_handoff_receipt_hash
      OR NEW.whatsapp_handoff_receipt_expires_at IS DISTINCT FROM OLD.whatsapp_handoff_receipt_expires_at THEN
      RAISE EXCEPTION 'Handoff receipt is immutable' USING ERRCODE = '42501';
    END IF;
    IF NEW.whatsapp_handoff_attempted_at IS DISTINCT FROM OLD.whatsapp_handoff_attempted_at
      AND (current_user <> 'service_role' OR OLD.whatsapp_handoff_attempted_at IS NOT NULL
        OR NEW.whatsapp_handoff_attempted_at IS NULL OR OLD.whatsapp_handoff_receipt_expires_at IS NULL
        OR NEW.whatsapp_handoff_attempted_at <> pg_catalog.statement_timestamp()
        OR NEW.whatsapp_handoff_attempted_at > OLD.whatsapp_handoff_receipt_expires_at)
    THEN RAISE EXCEPTION 'Handoff attempt is server-controlled and write-once' USING ERRCODE = '42501'; END IF;
  END IF;
  RETURN NEW;
END $function$;
REVOKE ALL ON FUNCTION public.eut_contact_message_handoff_guard() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER trg_contact_messages_handoff_guard
BEFORE INSERT OR UPDATE OF whatsapp_handoff_receipt_hash, whatsapp_handoff_receipt_expires_at, whatsapp_handoff_attempted_at
ON public.contact_messages FOR EACH ROW EXECUTE FUNCTION public.eut_contact_message_handoff_guard();

-- Only a trusted server identity may invoke this RPC. Invoker semantics, no
-- SECURITY DEFINER, no public SELECT/UPDATE or privileged public endpoint.
-- True = first attempt or idempotent replay; false = invalid/unknown/expired.
-- Never confirms navigation, message transmission, receipt, response or payment.
CREATE FUNCTION public.eut_record_contact_whatsapp_attempt(_request_id uuid, _receipt text)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $function$
DECLARE
  receipt_hash text;
BEGIN
  IF _request_id IS NULL OR _receipt IS NULL OR _receipt !~ '^[a-f0-9]{64}$' THEN
    RETURN false;
  END IF;
  receipt_hash := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(_receipt, 'UTF8')), 'hex');
  UPDATE public.contact_messages
     SET whatsapp_handoff_attempted_at = pg_catalog.statement_timestamp()
   WHERE id = _request_id
     AND whatsapp_handoff_receipt_hash = receipt_hash
     AND whatsapp_handoff_receipt_expires_at >= pg_catalog.statement_timestamp()
     AND whatsapp_handoff_attempted_at IS NULL;
  IF FOUND THEN RETURN true; END IF;
  -- A retry of a previously acknowledged write must not update updated_at,
  -- change status or create another row. After expiry, no capability is valid.
  RETURN EXISTS (
    SELECT 1 FROM public.contact_messages
    WHERE id = _request_id
      AND whatsapp_handoff_receipt_hash = receipt_hash
      AND whatsapp_handoff_receipt_expires_at >= pg_catalog.statement_timestamp()
      AND whatsapp_handoff_attempted_at IS NOT NULL
  );
END $function$;
REVOKE ALL ON FUNCTION public.eut_record_contact_whatsapp_attempt(uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.eut_record_contact_whatsapp_attempt(uuid,text) TO service_role;

COMMIT;
