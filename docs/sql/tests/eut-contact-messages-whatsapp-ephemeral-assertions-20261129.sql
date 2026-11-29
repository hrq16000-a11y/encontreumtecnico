-- IDs e contatos sintéticos. Nenhum envio real.
DO $test$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.contact_messages WHERE id='00000000-0000-4000-8000-000000000010' AND email='historico@example.test' AND whatsapp_e164 IS NULL AND status='nova')
  THEN RAISE EXCEPTION 'pedido histórico alterado'; END IF;
END $test$;
SET ROLE anon;
INSERT INTO public.contact_messages(id,name,email,whatsapp_e164,subject,message)
VALUES ('00000000-0000-4000-8000-000000000011','Cliente sintético',NULL,'+5541999991234','Atendimento','Descrição sintética do problema');
INSERT INTO public.contact_messages(id,name,email,subject,message)
VALUES ('00000000-0000-4000-8000-000000000012','Cliente legado','legado@example.test','Atendimento','Descrição sintética do problema');
INSERT INTO public.contact_messages(id,name,email,whatsapp_e164,subject,message)
VALUES ('00000000-0000-4000-8000-000000000013','Cliente sintético','dois@example.test','+5541999994321','Atendimento','Descrição sintética do problema');
DO $test$
BEGIN
  IF (SELECT count(*) FROM public.contact_messages) <> 0 THEN RAISE EXCEPTION 'anon leu dados privados'; END IF;
  BEGIN
    INSERT INTO public.contact_messages(name,subject,message) VALUES ('Sem contato','Atendimento','Descrição sintética do problema');
    RAISE EXCEPTION 'aceitou ausência de contato';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN
    INSERT INTO public.contact_messages(name,email,whatsapp_e164,subject,message) VALUES ('WhatsApp inválido','a@example.test','123','Atendimento','Descrição sintética do problema');
    RAISE EXCEPTION 'aceitou telefone inválido';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN
    INSERT INTO public.contact_messages(name,email,subject,message) VALUES ('E-mail inválido','invalido','Atendimento','Descrição sintética do problema');
    RAISE EXCEPTION 'aceitou email inválido';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN
    INSERT INTO public.contact_messages(name,whatsapp_e164,subject,message,status) VALUES ('Status inválido','+5541999991234','Atendimento','Descrição sintética do problema','respondida');
    RAISE EXCEPTION 'anon inseriu status proibido';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    INSERT INTO public.contact_messages(id,name,whatsapp_e164,subject,message) VALUES ('00000000-0000-4000-8000-000000000011','Duplicado','+5541999991234','Atendimento','Descrição sintética do problema');
    RAISE EXCEPTION 'aceitou protocolo duplicado';
  EXCEPTION WHEN unique_violation THEN NULL; END;
END $test$;
RESET ROLE;
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',false);
DO $test$
DECLARE n int;
BEGIN
  IF (SELECT count(*) FROM public.contact_messages) <> 0 THEN RAISE EXCEPTION 'cliente leu dados privados'; END IF;
  UPDATE public.contact_messages SET status='respondida';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN RAISE EXCEPTION 'cliente alterou pedidos'; END IF;
END $test$;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
DO $test$
DECLARE n int;
BEGIN
  IF (SELECT count(*) FROM public.contact_messages) <> 4 THEN RAISE EXCEPTION 'admin não encontrou os 4 pedidos'; END IF;
  UPDATE public.contact_messages SET status='respondida' WHERE id='00000000-0000-4000-8000-000000000011' AND whatsapp_e164='+5541999991234' AND email IS NULL;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN RAISE EXCEPTION 'admin não alterou status de pedido WhatsApp'; END IF;
END $test$;
RESET ROLE;
SELECT 'PASS: histórico, WhatsApp-only, e-mail-only, ambos, validação, idempotência e RLS' AS resultado;
