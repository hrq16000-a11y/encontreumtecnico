-- R25.2 only: fail closed if any reference/history exists; never remove R24.
BEGIN;
LOCK TABLE eut_knowledge.price_references,eut_knowledge.price_revisions IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM eut_knowledge.price_references) OR EXISTS (SELECT 1 FROM eut_knowledge.price_revisions) THEN
    RAISE EXCEPTION 'Rollback bloqueado: preservar referências e auditoria';
  END IF;
END $$;
DROP FUNCTION public.eut_admin_price_reference_write(uuid,integer,text,text,text,jsonb,text);
DROP FUNCTION public.eut_admin_price_reference_read(uuid,integer,integer);
DROP FUNCTION eut_knowledge.admin_price_write(uuid,integer,text,text,text,jsonb,text);
DROP FUNCTION eut_knowledge.admin_price_read(uuid,integer,integer);
DROP FUNCTION eut_knowledge.validate_price_payload(jsonb,text);
DROP FUNCTION eut_knowledge.validate_price_amount(jsonb);
ALTER TABLE eut_knowledge.price_references DROP CONSTRAINT eut_prices_current_revision_fk;
DROP TABLE eut_knowledge.price_revisions;
DROP TABLE eut_knowledge.price_references;
COMMIT;
