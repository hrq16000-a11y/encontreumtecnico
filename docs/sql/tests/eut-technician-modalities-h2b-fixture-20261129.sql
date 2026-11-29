-- Isolated fixture extension; only after the guarded admin CRUD fixture.
DO $$ BEGIN
  IF current_database()<>'eut_fixture' OR current_user<>'eut_fixture'
  THEN RAISE EXCEPTION 'Refusing fixture outside disposable instance'; END IF;
END $$;
CREATE ROLE service_role NOLOGIN;
CREATE FUNCTION public.eut_account_operational() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT auth.uid() IS NOT NULL AND NOT EXISTS (
   SELECT 1 FROM eut_moderation.blocked_accounts b WHERE b.user_id=auth.uid());
$$;
-- Mirror the owner/public predicates from metadata; no production data.
ALTER TABLE public.technicians ENABLE ROW LEVEL SECURITY;
GRANT SELECT,UPDATE ON public.technicians TO authenticated;
GRANT SELECT ON public.technicians TO anon;
CREATE POLICY fixture_public ON public.technicians FOR SELECT TO anon,authenticated USING(status='aprovado');
CREATE POLICY fixture_owner ON public.technicians FOR SELECT TO authenticated USING(auth.uid()=user_id);
CREATE POLICY fixture_owner_change ON public.technicians FOR UPDATE TO authenticated
 USING(auth.uid()=user_id AND status NOT IN ('suspenso','rejeitado'))
 WITH CHECK(auth.uid()=user_id AND status='pendente');
INSERT INTO eut_moderation.admin_technician_records(id,origin,source_id,display_name,city_ibge_id,category_slugs,service_slugs)
VALUES ('20000000-0000-4000-8000-000000000001','manual','fixture-one','Sintético A',4125506,ARRAY['computadores'],ARRAY['manutencao-pc']),
       ('20000000-0000-4000-8000-000000000002','manual','fixture-two','Sintético B',4125506,ARRAY['computadores'],ARRAY['manutencao-pc']);
INSERT INTO eut_moderation.admin_technician_record_contacts(record_id,phone_e164,contact_suspended)
VALUES ('20000000-0000-4000-8000-000000000001','+5541999990003',false),
       ('20000000-0000-4000-8000-000000000002','+5541999990004',true);
