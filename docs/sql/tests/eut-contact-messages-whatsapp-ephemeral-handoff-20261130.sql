-- Disposable CI fixture ONLY; original contact contract was already tested.
-- All values are synthetic. No productive contact, credentials or network.
SET ROLE anon;
INSERT INTO public.contact_messages(id,name,email,subject,message,whatsapp_handoff_receipt_hash)
VALUES
 ('00000000-0000-4000-8000-000000000021','Cliente sintético','one@example.test','Atendimento','Relato sintético para fixture',encode(sha256(convert_to(repeat('a',64),'UTF8')),'hex')),
 ('00000000-0000-4000-8000-000000000022','Cliente sintético','two@example.test','Atendimento','Relato sintético para fixture',encode(sha256(convert_to(repeat('b',64),'UTF8')),'hex')),
 ('00000000-0000-4000-8000-000000000023','Cliente sintético','three@example.test','Atendimento','Relato sintético para fixture',encode(sha256(convert_to(repeat('c',64),'UTF8')),'hex'));
DO $test$
BEGIN
  IF (SELECT count(*) FROM public.contact_messages) <> 0 THEN RAISE EXCEPTION 'anon leaked records'; END IF;
  BEGIN
    PERFORM public.eut_record_contact_whatsapp_attempt('00000000-0000-4000-8000-000000000021',repeat('a',64));
    RAISE EXCEPTION 'anon invoked service-only RPC';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    INSERT INTO public.contact_messages(name,email,subject,message,whatsapp_handoff_attempted_at)
      VALUES ('Cliente sintético','fake@example.test','Atendimento','Relato sintético para fixture',now());
    RAISE EXCEPTION 'anon forged attempt';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    INSERT INTO public.contact_messages(name,email,subject,message,whatsapp_handoff_receipt_expires_at)
      VALUES ('Cliente sintético','fake2@example.test','Atendimento','Relato sintético para fixture',now()+interval '1 day');
    RAISE EXCEPTION 'anon forged expiry';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    INSERT INTO public.contact_messages(name,email,subject,message,whatsapp_handoff_receipt_hash)
      VALUES ('Cliente sintético','fake3@example.test','Atendimento','Relato sintético para fixture','invalid');
    RAISE EXCEPTION 'accepted invalid hash';
  EXCEPTION WHEN check_violation THEN NULL; END;
END $test$;
RESET ROLE;

-- Simulate expiry ONLY in the disposable fixture, never a productive row.
ALTER TABLE public.contact_messages DISABLE TRIGGER trg_contact_messages_handoff_guard;
UPDATE public.contact_messages SET whatsapp_handoff_receipt_expires_at=now()-interval '1 second'
  WHERE id='00000000-0000-4000-8000-000000000023';
ALTER TABLE public.contact_messages ENABLE TRIGGER trg_contact_messages_handoff_guard;

SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',false);
DO $test$
BEGIN
  IF (SELECT count(*) FROM public.contact_messages) <> 0 THEN RAISE EXCEPTION 'authenticated visitor leaked records'; END IF;
  BEGIN
    PERFORM public.eut_record_contact_whatsapp_attempt('00000000-0000-4000-8000-000000000021',repeat('a',64));
    RAISE EXCEPTION 'visitor invoked service-only RPC';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $test$;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
DO $test$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.contact_messages WHERE id='00000000-0000-4000-8000-000000000021' AND whatsapp_handoff_attempted_at IS NULL AND whatsapp_handoff_receipt_expires_at > now())
    THEN RAISE EXCEPTION 'admin cannot see unattempted request'; END IF;
  BEGIN
    UPDATE public.contact_messages SET whatsapp_handoff_attempted_at=now() WHERE id='00000000-0000-4000-8000-000000000021';
    RAISE EXCEPTION 'admin forged handoff';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    UPDATE public.contact_messages SET whatsapp_handoff_receipt_hash=repeat('d',64) WHERE id='00000000-0000-4000-8000-000000000021';
    RAISE EXCEPTION 'admin replaced receipt';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    PERFORM public.eut_record_contact_whatsapp_attempt('00000000-0000-4000-8000-000000000021',repeat('a',64));
    RAISE EXCEPTION 'admin invoked service-only RPC';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $test$;
RESET ROLE;

SET ROLE service_role;
DO $test$
BEGIN
  IF public.eut_record_contact_whatsapp_attempt('00000000-0000-4000-8000-000000000021',repeat('b',64))
    OR public.eut_record_contact_whatsapp_attempt('00000000-0000-4000-8000-000000000022',repeat('a',64))
    OR public.eut_record_contact_whatsapp_attempt('00000000-0000-4000-8000-000000000023',repeat('c',64))
    OR public.eut_record_contact_whatsapp_attempt('00000000-0000-4000-8000-000000000099',repeat('a',64))
    OR public.eut_record_contact_whatsapp_attempt('00000000-0000-4000-8000-000000000010',repeat('a',64))
    OR public.eut_record_contact_whatsapp_attempt('00000000-0000-4000-8000-000000000021','invalid')
    THEN RAISE EXCEPTION 'invalid/cross/expired receipt accepted'; END IF;
  IF NOT public.eut_record_contact_whatsapp_attempt('00000000-0000-4000-8000-000000000021',repeat('a',64))
    THEN RAISE EXCEPTION 'valid receipt rejected'; END IF;
END $test$;
CREATE TEMP TABLE handoff_first_snapshot AS
SELECT id,whatsapp_handoff_attempted_at,updated_at,status FROM public.contact_messages
  WHERE id='00000000-0000-4000-8000-000000000021';
SELECT pg_sleep(0.05);
DO $test$
BEGIN
  IF NOT public.eut_record_contact_whatsapp_attempt('00000000-0000-4000-8000-000000000021',repeat('a',64))
    THEN RAISE EXCEPTION 'idempotent replay rejected'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.contact_messages c JOIN handoff_first_snapshot s USING(id)
    WHERE c.whatsapp_handoff_attempted_at=s.whatsapp_handoff_attempted_at AND c.updated_at=s.updated_at
      AND c.status=s.status AND c.status='nova' AND c.whatsapp_handoff_attempted_at IS NOT NULL)
    THEN RAISE EXCEPTION 'replay changed timestamp or status'; END IF;
  IF (SELECT count(*) FROM public.contact_messages WHERE whatsapp_handoff_attempted_at IS NOT NULL) <> 1
    OR (SELECT count(*) FROM public.contact_messages) <> 7
    THEN RAISE EXCEPTION 'duplicate or foreign update'; END IF;
END $test$;
RESET ROLE;
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
UPDATE public.contact_messages SET status='respondida' WHERE id='00000000-0000-4000-8000-000000000021';
DO $test$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.contact_messages WHERE id='00000000-0000-4000-8000-000000000021'
    AND status='respondida' AND whatsapp_handoff_attempted_at IS NOT NULL)
    THEN RAISE EXCEPTION 'normal admin status update regressed'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.contact_messages WHERE id='00000000-0000-4000-8000-000000000010'
    AND whatsapp_handoff_attempted_at IS NULL AND whatsapp_handoff_receipt_hash IS NULL AND email='historico@example.test')
    THEN RAISE EXCEPTION 'historical record changed'; END IF;
END $test$;
RESET ROLE;
SELECT 'PASS: first attempt, idempotent replay, cross-UUID and expiration protection, RLS, preserved legacy/admin flow' AS result;
