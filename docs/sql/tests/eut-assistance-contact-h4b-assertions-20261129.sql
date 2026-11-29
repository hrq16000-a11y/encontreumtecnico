DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.contact_messages WHERE email='legacy@example.test' AND whatsapp_e164 IS NULL)
  THEN RAISE EXCEPTION 'legacy not preserved'; END IF;
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.contact_messages'::regclass)
  THEN RAISE EXCEPTION 'RLS disabled'; END IF;
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.contact_messages'::regclass AND NOT convalidated)
  THEN RAISE EXCEPTION 'unvalidated constraint'; END IF;
END $$;
SET ROLE anon;
INSERT INTO public.contact_messages (id,name,email,subject,message) VALUES
 ('00000000-0000-4000-8000-000000000002','QA email','qa@example.test','QA email','Synthetic request');
INSERT INTO public.contact_messages (id,name,email,whatsapp_e164,subject,message) VALUES
 ('00000000-0000-4000-8000-000000000003','QA WA',NULL,'+5541999991234','QA WA','Synthetic request'),
 ('00000000-0000-4000-8000-000000000004','QA both','qa@example.test','+5541999991234','QA both','Synthetic request');
DO $$
BEGIN
  IF (SELECT count(*) FROM public.contact_messages) != 0 THEN RAISE EXCEPTION 'anon reads private messages'; END IF;
  BEGIN
    INSERT INTO public.contact_messages (name,subject,message) VALUES ('QA missing','QA missing','Synthetic request');
    RAISE EXCEPTION 'missing contact accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN
    INSERT INTO public.contact_messages (name,whatsapp_e164,subject,message) VALUES ('QA bad WA','41999991234','QA bad','Synthetic request');
    RAISE EXCEPTION 'invalid WA accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN
    INSERT INTO public.contact_messages (name,email,whatsapp_e164,subject,message) VALUES ('QA bad email','invalid','+5541999991234','QA bad','Synthetic request');
    RAISE EXCEPTION 'invalid email accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN
    INSERT INTO public.contact_messages (id,name,whatsapp_e164,subject,message) VALUES ('00000000-0000-4000-8000-000000000003','QA duplicate','+5541999991234','QA duplicate','Synthetic request');
    RAISE EXCEPTION 'duplicate accepted';
  EXCEPTION WHEN unique_violation THEN NULL; END;
  BEGIN
    INSERT INTO public.contact_messages (name,whatsapp_e164,subject,message,status) VALUES ('QA status','+5541999991234','QA status','Synthetic request','respondida');
    RAISE EXCEPTION 'anon non-new insert accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  UPDATE public.contact_messages SET status='arquivada';
  IF FOUND THEN RAISE EXCEPTION 'anon updates private messages'; END IF;
  DELETE FROM public.contact_messages;
  IF FOUND THEN RAISE EXCEPTION 'anon deletes private messages'; END IF;
END $$;

RESET ROLE;
SET ROLE authenticated;
DO $$ BEGIN
  IF (SELECT count(*) FROM public.contact_messages) != 0 THEN RAISE EXCEPTION 'non-admin reads messages'; END IF;
  UPDATE public.contact_messages SET status='arquivada';
  IF FOUND THEN RAISE EXCEPTION 'non-admin changed messages'; END IF;
END $$;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', false);
DO $$ BEGIN
  IF (SELECT count(*) FROM public.contact_messages) != 4 THEN RAISE EXCEPTION 'admin cannot read expected records'; END IF;
  UPDATE public.contact_messages SET status='respondida' WHERE id='00000000-0000-4000-8000-000000000003';
  IF NOT FOUND THEN RAISE EXCEPTION 'admin cannot update WA-only record'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.contact_messages WHERE id='00000000-0000-4000-8000-000000000003'
    AND email IS NULL AND whatsapp_e164='+5541999991234' AND status='respondida')
  THEN RAISE EXCEPTION 'WA-only record not persisted correctly'; END IF;
END $$;
RESET ROLE;
