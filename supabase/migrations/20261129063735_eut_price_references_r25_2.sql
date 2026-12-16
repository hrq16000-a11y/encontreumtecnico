-- R25.2 candidate only. Depends on R24.3 and the existing EUT catalogs. Never auto-apply.
BEGIN;
CREATE TABLE eut_knowledge.price_references (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('service','displacement','material')),
  slug text NOT NULL CHECK (char_length(slug) BETWEEN 3 AND 120 AND slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  created_by uuid NOT NULL,
  current_revision integer NOT NULL CHECK (current_revision > 0),
  UNIQUE (kind, slug)
);
CREATE TABLE eut_knowledge.price_revisions (
  reference_id uuid NOT NULL REFERENCES eut_knowledge.price_references(id) ON DELETE RESTRICT,
  revision integer NOT NULL CHECK (revision > 0),
  action text NOT NULL CHECK (action IN ('create','save','review','approve','archive','reopen')),
  status text NOT NULL CHECK (status IN ('draft','in_review','approved','archived')),
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object' AND octet_length(payload::text) <= 16384),
  actor_id uuid NOT NULL,
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 8 AND 400),
  changed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (reference_id, revision)
);
ALTER TABLE eut_knowledge.price_references ADD CONSTRAINT eut_prices_current_revision_fk
  FOREIGN KEY (id, current_revision) REFERENCES eut_knowledge.price_revisions(reference_id, revision)
  DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE eut_knowledge.price_references ENABLE ROW LEVEL SECURITY;
ALTER TABLE eut_knowledge.price_revisions ENABLE ROW LEVEL SECURITY;
-- No direct client access, including admins. RLS has no permissive policies.
REVOKE ALL ON eut_knowledge.price_references, eut_knowledge.price_revisions FROM PUBLIC, anon, authenticated, service_role;

-- Strict snapshot, not a public quote. Keys not listed are rejected.
CREATE FUNCTION eut_knowledge.validate_price_amount(p jsonb) RETURNS void
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
DECLARE k text; n numeric; lo numeric; hi numeric;
BEGIN
  IF p IS NULL OR jsonb_typeof(p) <> 'object' OR NOT (p ?& ARRAY['min_cents','max_cents','unit'])
     OR EXISTS (SELECT 1 FROM jsonb_object_keys(p) AS t(key) WHERE key NOT IN ('min_cents','max_cents','reference_cents','unit')) THEN
    RAISE EXCEPTION 'Faixa monetária inválida' USING ERRCODE='22023';
  END IF;
  IF jsonb_typeof(p->'unit') IS DISTINCT FROM 'string' OR p->>'unit' NOT IN
    ('service','hour','visit','km','item','day','diagnosis','month','m2') THEN
    RAISE EXCEPTION 'Unidade explícita obrigatória' USING ERRCODE='22023';
  END IF;
  FOREACH k IN ARRAY ARRAY['min_cents','max_cents','reference_cents'] LOOP
    IF k='reference_cents' AND (p->k IS NULL OR p->k='null'::jsonb) THEN CONTINUE; END IF;
    IF jsonb_typeof(p->k) IS DISTINCT FROM 'number' THEN
      RAISE EXCEPTION 'Centavos inteiros obrigatórios' USING ERRCODE='22023';
    END IF;
    n := (p->>k)::numeric;
    IF n < 0 OR n > 9007199254740991 OR trunc(n) <> n THEN
      RAISE EXCEPTION 'Centavos fora dos limites de representação' USING ERRCODE='22023';
    END IF;
  END LOOP;
  lo := (p->>'min_cents')::numeric; hi := (p->>'max_cents')::numeric;
  IF lo > hi OR (p->>'reference_cents')::numeric NOT BETWEEN lo AND hi THEN
    RAISE EXCEPTION 'Intervalo incoerente' USING ERRCODE='22023';
  END IF;
END;
$$;

CREATE FUNCTION eut_knowledge.validate_price_payload(p jsonb, p_kind text) RETURNS void
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
DECLARE k text; observed date; expires date; component_record record;
BEGIN
  IF p IS NULL OR jsonb_typeof(p) <> 'object' OR octet_length(p::text) > 16384 THEN
    RAISE EXCEPTION 'Referência inválida' USING ERRCODE='22023';
  END IF;
  IF EXISTS (SELECT 1 FROM jsonb_object_keys(p) AS t(key) WHERE key NOT IN
    ('title','category_slug','service_slug','scope','municipality_id','uf','region_label','modality',
     'complexity','urgency','currency','amount','composition','source_org','source_url','evidence_ref',
     'methodology','source_scope','observed_on','valid_until','exposure_intent')) THEN
    RAISE EXCEPTION 'Campos de preço não permitidos' USING ERRCODE='22023';
  END IF;
  FOREACH k IN ARRAY ARRAY['title','category_slug','service_slug','scope','uf','modality','complexity',
    'urgency','currency','source_org','methodology','source_scope','observed_on','valid_until'] LOOP
    IF jsonb_typeof(p->k) IS DISTINCT FROM 'string' OR char_length(btrim(p->>k)) NOT BETWEEN 1 AND 1000 THEN
      RAISE EXCEPTION 'Campo obrigatório inválido: %', k USING ERRCODE='22023';
    END IF;
  END LOOP;
  FOREACH k IN ARRAY ARRAY['region_label','source_url','evidence_ref'] LOOP
    IF p->k IS NULL OR p->k='null'::jsonb THEN CONTINUE; END IF;
    IF jsonb_typeof(p->k) <> 'string' OR char_length(btrim(p->>k)) NOT BETWEEN 1 AND 1000 THEN
      RAISE EXCEPTION 'Campo opcional inválido: %', k USING ERRCODE='22023';
    END IF;
  END LOOP;
  IF p_kind NOT IN ('service','displacement','material') OR p_kind IS NULL
     OR p->>'currency' <> 'BRL'
     OR p->>'modality' NOT IN ('onsite_customer','remote','bench_pickup_delivery')
     OR p->>'complexity' NOT IN ('basic','intermediate','advanced','unknown','not_applicable')
     OR p->>'urgency' NOT IN ('standard','urgent','unknown','not_applicable')
     OR jsonb_typeof(p->'exposure_intent') IS DISTINCT FROM 'boolean'
     OR (p_kind <> 'service' AND p->'exposure_intent' = 'true'::jsonb) THEN
    RAISE EXCEPTION 'Classificação incompatível' USING ERRCODE='22023';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.eut_service_types t JOIN public.eut_service_categories c
    ON c.slug=t.category_slug WHERE t.slug=p->>'service_slug' AND c.slug=p->>'category_slug'
    AND t.active AND c.active) THEN
    RAISE EXCEPTION 'Serviço/categoria canônicos ativos obrigatórios' USING ERRCODE='22023';
  END IF;
  IF p->>'scope'='municipality' THEN
    IF jsonb_typeof(p->'municipality_id') IS DISTINCT FROM 'number'
       OR (p->>'municipality_id') !~ '^[0-9]{7}$'
       OR p->>'region_label' IS NOT NULL THEN
      RAISE EXCEPTION 'Escopo municipal inválido' USING ERRCODE='22023';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.eut_ibge_municipalities m
      WHERE m.id=(p->>'municipality_id')::integer AND m.uf=p->>'uf') THEN
      RAISE EXCEPTION 'Município/UF incompatíveis' USING ERRCODE='22023';
    END IF;
  ELSIF p->>'scope'='region' THEN
    IF p->>'municipality_id' IS NOT NULL OR p->>'region_label' IS NULL
       OR NOT EXISTS (SELECT 1 FROM public.eut_ibge_municipalities m WHERE m.uf=p->>'uf') THEN
      RAISE EXCEPTION 'Abrangência regional explícita e UF obrigatórias' USING ERRCODE='22023';
    END IF;
  ELSE RAISE EXCEPTION 'Escopo inválido' USING ERRCODE='22023';
  END IF;
  PERFORM eut_knowledge.validate_price_amount(p->'amount');
  -- Component values retain their own units. No imputation of zero or summing.
  IF p->'composition' IS NULL OR jsonb_typeof(p->'composition') <> 'object'
     OR NOT ((p->'composition') ?& ARRAY['labor','materials','travel'])
     OR EXISTS (SELECT 1 FROM jsonb_object_keys(p->'composition') AS t(key)
                WHERE key NOT IN ('labor','materials','travel')) THEN
    RAISE EXCEPTION 'Composição explícita obrigatória (null = desconhecido)' USING ERRCODE='22023';
  END IF;
  FOR component_record IN SELECT key,value FROM jsonb_each(p->'composition') LOOP
    IF component_record.value <> 'null'::jsonb THEN PERFORM eut_knowledge.validate_price_amount(component_record.value); END IF;
  END LOOP;
  -- No credentials, query strings, fragments or free-form private document contents.
  IF (p->>'source_url' IS NULL AND p->>'evidence_ref' IS NULL)
     OR (p->>'source_url' IS NOT NULL AND p->>'source_url' !~
       '^https://[A-Za-z0-9][A-Za-z0-9.-]*(:443)?(/[A-Za-z0-9._~/%+-]*)?$')
     OR (p->>'evidence_ref' IS NOT NULL AND p->>'evidence_ref' !~ '^[A-Za-z0-9][A-Za-z0-9._:-]{2,119}$') THEN
    RAISE EXCEPTION 'Fonte HTTPS ou identificador opaco de evidência obrigatório' USING ERRCODE='22023';
  END IF;
  IF (p->>'observed_on') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
     OR (p->>'valid_until') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN
    RAISE EXCEPTION 'Datas ISO obrigatórias' USING ERRCODE='22023';
  END IF;
  BEGIN
    observed := (p->>'observed_on')::date; expires := (p->>'valid_until')::date;
  EXCEPTION WHEN datetime_field_overflow OR invalid_datetime_format THEN
    RAISE EXCEPTION 'Data inválida' USING ERRCODE='22023';
  END;
  IF observed > (CURRENT_TIMESTAMP AT TIME ZONE 'America/Sao_Paulo')::date OR expires < observed THEN
    RAISE EXCEPTION 'Período inválido' USING ERRCODE='22023';
  END IF;
END;
$$;

CREATE FUNCTION eut_knowledge.admin_price_write(
  p_reference_id uuid, p_expected_revision integer, p_kind text, p_slug text,
  p_action text, p_payload jsonb, p_reason text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  v_actor uuid := eut_knowledge.admin_actor();
  v_entry eut_knowledge.price_references%ROWTYPE;
  v_previous eut_knowledge.price_revisions%ROWTYPE;
  v_payload jsonb;
  v_status text;
  v_reason text := btrim(coalesce(p_reason,''));
  v_revision integer;
BEGIN
  IF char_length(v_reason) NOT BETWEEN 8 AND 400 OR p_action IS NULL THEN
    RAISE EXCEPTION 'Ação e motivo obrigatório (8 a 400 caracteres)' USING ERRCODE = '22023';
  END IF;
  IF p_action = 'create' THEN
    IF p_reference_id IS NOT NULL OR p_expected_revision IS DISTINCT FROM 0 OR p_kind IS NULL OR p_slug IS NULL THEN
      RAISE EXCEPTION 'Identidade de criação inválida' USING ERRCODE = '22023';
    END IF;
    PERFORM eut_knowledge.validate_price_payload(p_payload,p_kind);
    INSERT INTO eut_knowledge.price_references(kind, slug, created_by, current_revision)
      VALUES (p_kind, p_slug, v_actor, 1) RETURNING * INTO v_entry;
    v_payload := p_payload; v_status := 'draft'; v_revision := 1;
  ELSE
    IF p_reference_id IS NULL OR p_expected_revision IS NULL OR p_expected_revision < 1
       OR p_kind IS NOT NULL OR p_slug IS NOT NULL THEN
      RAISE EXCEPTION 'Identidade de edição inválida' USING ERRCODE = '22023';
    END IF;
    SELECT * INTO v_entry FROM eut_knowledge.price_references e WHERE e.id = p_reference_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Referência de preço não encontrada' USING ERRCODE = 'P0002'; END IF;
    IF v_entry.current_revision <> p_expected_revision THEN
      RAISE EXCEPTION 'Revisão desatualizada; recarregue o registro' USING ERRCODE = '40001';
    END IF;
    SELECT * INTO STRICT v_previous FROM eut_knowledge.price_revisions r
      WHERE r.reference_id = v_entry.id AND r.revision = v_entry.current_revision;
    v_payload := v_previous.payload;
    IF p_action = 'save' AND v_previous.status = 'draft' THEN
      PERFORM eut_knowledge.validate_price_payload(p_payload,v_entry.kind);
      v_payload := p_payload; v_status := 'draft';
    ELSIF p_payload IS NOT NULL THEN
      RAISE EXCEPTION 'A transição não aceita edição de conteúdo' USING ERRCODE = '22023';
    ELSIF p_action = 'review' AND v_previous.status = 'draft' THEN
      PERFORM eut_knowledge.validate_price_payload(v_payload,v_entry.kind);
      v_status := 'in_review';
    ELSIF p_action = 'approve' AND v_previous.status = 'in_review' THEN
      PERFORM eut_knowledge.validate_price_payload(v_payload,v_entry.kind);
      IF (v_payload->>'valid_until')::date < (CURRENT_TIMESTAMP AT TIME ZONE 'America/Sao_Paulo')::date THEN
        RAISE EXCEPTION 'Referência vencida' USING ERRCODE='22023';
      END IF;
      v_status := 'approved';
    ELSIF p_action = 'archive' AND v_previous.status <> 'archived' THEN
      v_status := 'archived';
    ELSIF p_action = 'reopen' AND v_previous.status <> 'draft' THEN
      v_status := 'draft';
    ELSE
      RAISE EXCEPTION 'Transição de preço inválida' USING ERRCODE = '22023';
    END IF;
    v_revision := v_entry.current_revision + 1;
  END IF;
  INSERT INTO eut_knowledge.price_revisions(reference_id, revision, action, status, payload, actor_id, reason)
    VALUES(v_entry.id, v_revision, p_action, v_status, v_payload, v_actor, v_reason);
  UPDATE eut_knowledge.price_references SET current_revision = v_revision WHERE id = v_entry.id;
  RETURN jsonb_build_object('id',v_entry.id,'revision',v_revision,'status',v_status);
END;
$$;

-- Null ID = paginated current metadata; a specific ID = paginated full history.
CREATE FUNCTION eut_knowledge.admin_price_read(p_reference_id uuid, p_limit integer, p_offset integer)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_result jsonb;
BEGIN
  PERFORM eut_knowledge.admin_actor();
  IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 100 OR p_offset IS NULL OR p_offset NOT BETWEEN 0 AND 100000 THEN
    RAISE EXCEPTION 'Paginação inválida' USING ERRCODE = '22023';
  END IF;
  SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.changed_at DESC, q.id, q.revision DESC), '[]'::jsonb)
    INTO v_result
  FROM (
    SELECT e.id, e.kind, e.slug, e.created_at, e.created_by, r.revision, r.status, r.action,
           CASE WHEN p_reference_id IS NULL THEN r.payload - ARRAY['evidence_ref','methodology','source_url'] ELSE r.payload END AS payload,
           r.actor_id, r.reason, r.changed_at
    FROM eut_knowledge.price_references e JOIN eut_knowledge.price_revisions r ON r.reference_id=e.id
    WHERE (p_reference_id IS NULL AND r.revision=e.current_revision) OR e.id=p_reference_id
    ORDER BY r.changed_at DESC, e.id, r.revision DESC LIMIT p_limit OFFSET p_offset
  ) q;
  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION eut_knowledge.validate_price_amount(jsonb),
  eut_knowledge.validate_price_payload(jsonb,text),
  eut_knowledge.admin_price_write(uuid,integer,text,text,text,jsonb,text),
  eut_knowledge.admin_price_read(uuid,integer,integer) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION eut_knowledge.admin_price_write(uuid,integer,text,text,text,jsonb,text),
  eut_knowledge.admin_price_read(uuid,integer,integer) TO authenticated;

-- Exposed RPCs are invokers. Authorization and privileged operations stay in the private schema.
CREATE FUNCTION public.eut_admin_price_reference_write(
  p_reference_id uuid, p_expected_revision integer, p_kind text, p_slug text,
  p_action text, p_payload jsonb, p_reason text
) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = pg_catalog AS $$
  SELECT eut_knowledge.admin_price_write(p_reference_id,p_expected_revision,p_kind,p_slug,p_action,p_payload,p_reason);
$$;
CREATE FUNCTION public.eut_admin_price_reference_read(p_reference_id uuid, p_limit integer, p_offset integer)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog AS $$
  SELECT eut_knowledge.admin_price_read(p_reference_id,p_limit,p_offset);
$$;
REVOKE ALL ON FUNCTION public.eut_admin_price_reference_write(uuid,integer,text,text,text,jsonb,text),
  public.eut_admin_price_reference_read(uuid,integer,integer) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.eut_admin_price_reference_write(uuid,integer,text,text,text,jsonb,text),
  public.eut_admin_price_reference_read(uuid,integer,integer) TO authenticated;
COMMIT;
