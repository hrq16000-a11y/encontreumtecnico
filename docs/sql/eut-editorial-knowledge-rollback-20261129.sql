-- Candidate rollback. Only permitted while the editorial store is empty.
-- Never delete history. If content exists, disable callers at application level
-- and preserve the schema for recovery; a new audited procedure is required.
BEGIN;
LOCK TABLE eut_knowledge.entries, eut_knowledge.revisions IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM eut_knowledge.entries) OR EXISTS (SELECT 1 FROM eut_knowledge.revisions) THEN
    RAISE EXCEPTION 'Rollback bloqueado: existem registros editoriais' USING ERRCODE = '55000';
  END IF;
END $$;
DROP FUNCTION public.eut_admin_knowledge_write(uuid,integer,text,text,text,jsonb,text);
DROP FUNCTION public.eut_admin_knowledge_read(uuid,integer,integer);
DROP FUNCTION eut_knowledge.admin_write(uuid,integer,text,text,text,jsonb,text);
DROP FUNCTION eut_knowledge.admin_read(uuid,integer,integer);
DROP FUNCTION eut_knowledge.validate_payload(jsonb);
DROP FUNCTION eut_knowledge.admin_actor();
ALTER TABLE eut_knowledge.entries DROP CONSTRAINT eut_knowledge_current_revision_fk;
DROP TABLE eut_knowledge.revisions;
DROP TABLE eut_knowledge.entries;
DROP SCHEMA eut_knowledge RESTRICT;
COMMIT;
