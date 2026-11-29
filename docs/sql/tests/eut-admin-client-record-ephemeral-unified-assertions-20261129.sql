-- Compare every existing source to the pre-A1.3 baseline and exercise the
-- new type through the actual unified RPC. Only synthetic IDs/contacts.
DO $fixture$
BEGIN
  IF current_database()<>'eut_fixture' OR current_user<>'eut_fixture'
  THEN RAISE EXCEPTION 'Fixture database guard rejected A1.3 assertions'; END IF;
END $fixture$;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
CREATE TEMP TABLE a13_baseline AS
  SELECT public.eut_admin_users_unified_360('', 'todos', 'todos',100,NULL,NULL) AS all_rows,
   public.eut_admin_users_unified_360('', 'todos', 'tecnico',100,NULL,NULL) AS tech_rows,
   (SELECT p.proowner FROM pg_proc p WHERE p.oid='public.eut_admin_users_unified_360(text,text,text,integer,text,text)'::regprocedure) AS owner_oid,
   (SELECT p.proacl FROM pg_proc p WHERE p.oid='public.eut_admin_users_unified_360(text,text,text,integer,text,text)'::regprocedure) AS acl;
\ir ../eut-admin-client-unified-proposal-20261129.sql

DO $f$
DECLARE
  before jsonb; after jsonb; remaining jsonb; tech_before jsonb; owner_before oid; acl_before aclitem[];
BEGIN
  SELECT b.all_rows,b.tech_rows,b.owner_oid,b.acl INTO before,tech_before,owner_before,acl_before FROM a13_baseline b;
  after:=public.eut_admin_users_unified_360('', 'todos','todos',100,NULL,NULL);
  IF after->>'has_more'<>'false' OR (after->>'total')::integer<>(before->>'total')::integer+
    (SELECT count(*) FROM eut_moderation.admin_client_records)
  THEN RAISE EXCEPTION 'Manual clients not counted before pagination'; END IF;
  SELECT coalesce(jsonb_agg(x.item ORDER BY x.position),'[]'::jsonb) INTO remaining
    FROM jsonb_array_elements(after->'items') WITH ORDINALITY x(item,position)
    WHERE x.item->>'record_key' NOT LIKE 'client-record:%';
  IF remaining IS DISTINCT FROM before->'items' OR
    public.eut_admin_users_unified_360('', 'todos','tecnico',100,NULL,NULL) IS DISTINCT FROM tech_before
  THEN RAISE EXCEPTION 'Prior source or technician query changed'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_proc p
    WHERE p.oid='public.eut_admin_users_unified_360(text,text,text,integer,text,text)'::regprocedure
      AND p.proowner=owner_before AND p.proacl IS NOT DISTINCT FROM acl_before
      AND p.prosecdef AND p.provolatile='s' AND p.proconfig=ARRAY['search_path=pg_catalog']::text[])
    OR has_function_privilege('anon','public.eut_admin_users_unified_360(text,text,text,integer,text,text)','EXECUTE')
    OR NOT has_function_privilege('authenticated','public.eut_admin_users_unified_360(text,text,text,integer,text,text)','EXECUTE')
    OR has_table_privilege('authenticated','eut_moderation.admin_client_records','SELECT')
  THEN RAISE EXCEPTION 'Function privilege/owner or private table regression'; END IF;
END $f$;

SET ROLE authenticated;
DO $f$
DECLARE actor text;
BEGIN
  FOREACH actor IN ARRAY ARRAY['','00000000-0000-4000-8000-000000000002',
    '00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000005',
    '00000000-0000-4000-8000-000000000006','00000000-0000-4000-8000-000000000007',
    '00000000-0000-4000-8000-000000000008'] LOOP
    PERFORM set_config('request.jwt.claim.sub',actor,true);
    BEGIN
      PERFORM public.eut_admin_users_unified_360('', 'todos','cliente',100,NULL,NULL);
      RAISE EXCEPTION 'Denied actor read unified query';
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  END LOOP;
END $f$;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);

DO $f$
DECLARE
  fields jsonb:='{"name":"A1.3 Homônimo sintético","cityId":4125506,"email":{"kind":"replace","value":"a13-fixture@example.invalid"},"phone":{"kind":"replace","value":"+5541999890301"}}';
  a uuid; b uuid; page1 jsonb; page2 jsonb; item1 jsonb; item2 jsonb; got jsonb;
  key_a text; key_b text; cursor_name text; cursor_key text;
BEGIN
  a:=(public.eut_admin_client_record_command(gen_random_uuid(),'create',NULL,NULL,fields,'Cadastro administrativo sintético')->>'record_id')::uuid;
  b:=(public.eut_admin_client_record_command(gen_random_uuid(),'create',NULL,NULL,
    fields||'{"cityId":null,"email":{"kind":"keep"},"phone":{"kind":"keep"}}','Cadastro administrativo sintético')->>'record_id')::uuid;
  key_a:='client-record:'||a::text; key_b:='client-record:'||b::text;
  PERFORM public.eut_admin_client_record_command(gen_random_uuid(),'archive',b,1,NULL,'Arquivamento administrativo sintético');
  page1:=public.eut_admin_users_unified_360('A1.3 Homônimo sintético','todos','cliente',1,NULL,NULL);
  cursor_name:=page1->'next_cursor'->>'after_name'; cursor_key:=page1->'next_cursor'->>'after_key';
  page2:=public.eut_admin_users_unified_360('A1.3 Homônimo sintético','todos','cliente',1,cursor_name,cursor_key);
  item1:=page1->'items'->0; item2:=page2->'items'->0;
  IF page1->>'total'<>'2' OR page2->>'total'<>'2' OR page1->>'has_more'<>'true'
    OR page2->>'has_more'<>'false' OR page2->'next_cursor'<>'null'::jsonb
    OR item1->>'record_key' IS DISTINCT FROM least(key_a,key_b)
    OR item2->>'record_key' IS DISTINCT FROM greatest(key_a,key_b)
    OR item1->'auth_user_id' IS DISTINCT FROM 'null'::jsonb OR item2->'auth_user_id' IS DISTINCT FROM 'null'::jsonb
    OR item1->'roles' IS DISTINCT FROM '["cliente"]'::jsonb OR item2->'roles' IS DISTINCT FROM '["cliente"]'::jsonb
  THEN RAISE EXCEPTION 'Homonym / stable cross-page order / count mismatch'; END IF;
  got:=public.eut_admin_users_unified_360('99989-0101','suspenso','cliente',10,NULL,NULL);
  IF got->>'total'<>'1' OR got->'items'->0->>'contact_restricted' IS DISTINCT FROM 'true'
    OR got->'items'->0->>'archived' IS DISTINCT FROM 'false'
  THEN RAISE EXCEPTION 'Restricted client state conflated with archival'; END IF;
  got:=public.eut_admin_users_unified_360(key_a,'ativo','cliente',10,NULL,NULL);
  IF got->>'total'<>'1' OR got->'items'->0->>'record_key' IS DISTINCT FROM key_a
    OR got->'items'->0->>'city_ibge_id' IS DISTINCT FROM '4125506'
    OR got->'items'->0->>'uf' IS DISTINCT FROM 'PR'
    OR got->'items'->0->>'revision' IS DISTINCT FROM '1'
    OR got->'items'->0->>'origin' IS DISTINCT FROM 'manual'
    OR got->'items'->0->>'email' IS DISTINCT FROM 'a13-fixture@example.invalid'
    OR got->'items'->0->>'phone' IS DISTINCT FROM '+5541999890301'
  THEN RAISE EXCEPTION 'Exact manual client projection mismatch'; END IF;
  got:=public.eut_admin_users_unified_360(key_b,'suspenso','cliente',10,NULL,NULL);
  IF got->>'total'<>'1' OR got->'items'->0->>'record_key' IS DISTINCT FROM key_b
    OR got->'items'->0->>'archived' IS DISTINCT FROM 'true'
    OR got->'items'->0->>'admin_active' IS DISTINCT FROM 'false'
    OR got->'items'->0->>'revision' IS DISTINCT FROM '2'
    OR got->'items'->0->'city_ibge_id' IS DISTINCT FROM 'null'::jsonb
  THEN RAISE EXCEPTION 'Archive independently projected'; END IF;
  IF public.eut_admin_users_unified_360(key_a,'suspenso','cliente',10,NULL,NULL)->>'total'<>'0'
    OR public.eut_admin_users_unified_360(key_b,'ativo','cliente',10,NULL,NULL)->>'total'<>'0'
    OR public.eut_admin_users_unified_360(key_a,'todos','tecnico',10,NULL,NULL)->>'total'<>'0'
    OR public.eut_admin_users_unified_360('a13-fixture@example.invalid','todos','cliente',10,NULL,NULL)->>'total'<>'1'
    OR public.eut_admin_users_unified_360('99989-0301','todos','cliente',10,NULL,NULL)->>'total'<>'1'
    OR NOT EXISTS (SELECT 1 FROM jsonb_array_elements(public.eut_admin_users_unified_360('São José dos Pinhais','todos','cliente',100,NULL,NULL)->'items') i
      WHERE i->>'record_key'=key_a)
  THEN RAISE EXCEPTION 'Role, state, contact or municipality filter mismatch'; END IF;
  PERFORM public.eut_admin_client_record_command(gen_random_uuid(),'restore',b,2,NULL,'Restauração administrativa sintética');
  got:=public.eut_admin_users_unified_360(key_b,'ativo','cliente',10,NULL,NULL);
  IF got->>'total'<>'1' OR got->'items'->0->>'revision' IS DISTINCT FROM '3'
  THEN RAISE EXCEPTION 'Restored client not reflected immediately'; END IF;
  RAISE NOTICE 'PASS: unified source, exact UUID, stable keyset, state/role/contact/city filters, archive and restore';
END $f$;
RESET ROLE;
