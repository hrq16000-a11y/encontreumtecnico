-- R24.2 candidate: additive, private editorial persistence. Never auto-apply.
-- Existing EUT schema dependencies: auth.uid(), auth.users, public.has_role,
-- public.app_role and public.eut_service_categories.slug. No production seed.
BEGIN;
CREATE SCHEMA eut_knowledge;
REVOKE ALL ON SCHEMA eut_knowledge FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE eut_knowledge.entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('guide','article','problem','symptom','solution','faq','preventive_guidance','hiring_criterion','source')),
  slug text NOT NULL CHECK (char_length(slug) BETWEEN 3 AND 120 AND slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  created_by uuid NOT NULL,
  current_revision integer NOT NULL CHECK (current_revision > 0),
  UNIQUE (kind, slug)
);
CREATE TABLE eut_knowledge.revisions (
  entry_id uuid NOT NULL REFERENCES eut_knowledge.entries(id) ON DELETE RESTRICT,
  revision integer NOT NULL CHECK (revision > 0),
  action text NOT NULL CHECK (action IN ('create','save','review','approve','archive','reopen')),
  status text NOT NULL CHECK (status IN ('draft','in_review','approved','archived')),
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object' AND octet_length(payload::text) <= 65536),
  actor_id uuid NOT NULL,
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 8 AND 400),
  changed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (entry_id, revision)
);
ALTER TABLE eut_knowledge.entries ADD CONSTRAINT eut_knowledge_current_revision_fk
  FOREIGN KEY (id, current_revision) REFERENCES eut_knowledge.revisions(entry_id, revision)
  DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE eut_knowledge.entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE eut_knowledge.revisions ENABLE ROW LEVEL SECURITY;
-- No direct client access, including admins. RLS has no permissive policies.
REVOKE ALL ON ALL TABLES IN SCHEMA eut_knowledge FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION eut_knowledge.admin_actor() RETURNS uuid
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE v_actor uuid := auth.uid();
BEGIN
  IF v_actor IS NULL OR NOT public.has_role(v_actor, 'admin'::public.app_role)
     OR NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = v_actor
                     AND u.email_confirmed_at IS NOT NULL AND nullif(btrim(u.email), '') IS NOT NULL) THEN
    RAISE EXCEPTION 'Admin confirmado obrigatório' USING ERRCODE = '42501';
  END IF;
  RETURN v_actor;
END;
$$;

-- Strict editorial snapshot; no caller-provided actor, timestamps or status.
CREATE FUNCTION eut_knowledge.validate_payload(p jsonb) RETURNS void
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF p IS NULL OR jsonb_typeof(p) <> 'object' OR octet_length(p::text) > 65536 THEN
    RAISE EXCEPTION 'Conteúdo editorial inválido' USING ERRCODE = '22023';
  END IF;
  IF NOT (p ?& ARRAY['title','summary','body']) OR EXISTS (
    SELECT 1 FROM jsonb_each(p) AS e(k,v)
    WHERE k NOT IN ('title','summary','body','category_slug','source_url','source_note','seo_title','seo_description')
       OR (jsonb_typeof(v) <> 'string' AND NOT (k NOT IN ('title','summary','body') AND v = 'null'::jsonb))
  ) THEN RAISE EXCEPTION 'Campos editoriais inválidos' USING ERRCODE = '22023'; END IF;
  IF char_length(btrim(p->>'title')) NOT BETWEEN 3 AND 160
     OR char_length(btrim(p->>'summary')) NOT BETWEEN 1 AND 500
     OR char_length(btrim(p->>'body')) NOT BETWEEN 1 AND 30000
     OR char_length(coalesce(p->>'source_note','')) > 500
     OR char_length(coalesce(p->>'seo_title','')) > 160
     OR char_length(coalesce(p->>'seo_description','')) > 320
     OR char_length(coalesce(p->>'category_slug','')) > 120
     OR char_length(coalesce(p->>'source_url','')) > 2048 THEN
    RAISE EXCEPTION 'Limites editoriais inválidos' USING ERRCODE = '22023';
  END IF;
  IF p->>'source_url' IS NOT NULL AND p->>'source_url' !~ '^https://[A-Za-z0-9][A-Za-z0-9.-]*([/?#][^[:space:]]*)?$' THEN
    RAISE EXCEPTION 'Fonte deve ser URL HTTPS sem credenciais' USING ERRCODE = '22023';
  END IF;
  IF p->>'category_slug' IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.eut_service_categories c WHERE c.slug = p->>'category_slug'
  ) THEN RAISE EXCEPTION 'Categoria inexistente' USING ERRCODE = '22023'; END IF;
END;
$$;

CREATE FUNCTION eut_knowledge.admin_write(
  p_entry_id uuid, p_expected_revision integer, p_kind text, p_slug text,
  p_action text, p_payload jsonb, p_reason text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  v_actor uuid := eut_knowledge.admin_actor();
  v_entry eut_knowledge.entries%ROWTYPE;
  v_previous eut_knowledge.revisions%ROWTYPE;
  v_payload jsonb;
  v_status text;
  v_reason text := btrim(coalesce(p_reason,''));
  v_revision integer;
BEGIN
  IF char_length(v_reason) NOT BETWEEN 8 AND 400 OR p_action IS NULL THEN
    RAISE EXCEPTION 'Ação e motivo obrigatório (8 a 400 caracteres)' USING ERRCODE = '22023';
  END IF;
  IF p_action = 'create' THEN
    IF p_entry_id IS NOT NULL OR p_expected_revision IS DISTINCT FROM 0 OR p_kind IS NULL OR p_slug IS NULL THEN
      RAISE EXCEPTION 'Identidade de criação inválida' USING ERRCODE = '22023';
    END IF;
    PERFORM eut_knowledge.validate_payload(p_payload);
    INSERT INTO eut_knowledge.entries(kind, slug, created_by, current_revision)
      VALUES (p_kind, p_slug, v_actor, 1) RETURNING * INTO v_entry;
    v_payload := p_payload; v_status := 'draft'; v_revision := 1;
  ELSE
    IF p_entry_id IS NULL OR p_expected_revision IS NULL OR p_expected_revision < 1
       OR p_kind IS NOT NULL OR p_slug IS NOT NULL THEN
      RAISE EXCEPTION 'Identidade de edição inválida' USING ERRCODE = '22023';
    END IF;
    SELECT * INTO v_entry FROM eut_knowledge.entries e WHERE e.id = p_entry_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Registro editorial não encontrado' USING ERRCODE = 'P0002'; END IF;
    IF v_entry.current_revision <> p_expected_revision THEN
      RAISE EXCEPTION 'Revisão desatualizada; recarregue o registro' USING ERRCODE = '40001';
    END IF;
    SELECT * INTO STRICT v_previous FROM eut_knowledge.revisions r
      WHERE r.entry_id = v_entry.id AND r.revision = v_entry.current_revision;
    v_payload := v_previous.payload;
    IF p_action = 'save' AND v_previous.status = 'draft' THEN
      PERFORM eut_knowledge.validate_payload(p_payload);
      v_payload := p_payload; v_status := 'draft';
    ELSIF p_payload IS NOT NULL THEN
      RAISE EXCEPTION 'A transição não aceita edição de conteúdo' USING ERRCODE = '22023';
    ELSIF p_action = 'review' AND v_previous.status = 'draft' THEN
      PERFORM eut_knowledge.validate_payload(v_payload);
      v_status := 'in_review';
    ELSIF p_action = 'approve' AND v_previous.status = 'in_review' THEN
      PERFORM eut_knowledge.validate_payload(v_payload);
      v_status := 'approved';
    ELSIF p_action = 'archive' AND v_previous.status <> 'archived' THEN
      v_status := 'archived';
    ELSIF p_action = 'reopen' AND v_previous.status <> 'draft' THEN
      v_status := 'draft';
    ELSE
      RAISE EXCEPTION 'Transição editorial inválida' USING ERRCODE = '22023';
    END IF;
    v_revision := v_entry.current_revision + 1;
  END IF;
  INSERT INTO eut_knowledge.revisions(entry_id, revision, action, status, payload, actor_id, reason)
    VALUES(v_entry.id, v_revision, p_action, v_status, v_payload, v_actor, v_reason);
  UPDATE eut_knowledge.entries SET current_revision = v_revision WHERE id = v_entry.id;
  RETURN jsonb_build_object('id',v_entry.id,'revision',v_revision,'status',v_status);
END;
$$;

-- Null ID = paginated current metadata; a specific ID = paginated full history.
CREATE FUNCTION eut_knowledge.admin_read(p_entry_id uuid, p_limit integer, p_offset integer)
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
           CASE WHEN p_entry_id IS NULL THEN r.payload - 'body' ELSE r.payload END AS payload,
           r.actor_id, r.reason, r.changed_at
    FROM eut_knowledge.entries e JOIN eut_knowledge.revisions r ON r.entry_id=e.id
    WHERE (p_entry_id IS NULL AND r.revision=e.current_revision) OR e.id=p_entry_id
    ORDER BY r.changed_at DESC, e.id, r.revision DESC LIMIT p_limit OFFSET p_offset
  ) q;
  RETURN v_result;
END;
$$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA eut_knowledge FROM PUBLIC, anon, authenticated, service_role;
GRANT USAGE ON SCHEMA eut_knowledge TO authenticated;
GRANT EXECUTE ON FUNCTION eut_knowledge.admin_write(uuid,integer,text,text,text,jsonb,text),
  eut_knowledge.admin_read(uuid,integer,integer) TO authenticated;

-- Exposed RPCs are invokers. Authorization and privileged operations stay in the private schema.
CREATE FUNCTION public.eut_admin_knowledge_write(
  p_entry_id uuid, p_expected_revision integer, p_kind text, p_slug text,
  p_action text, p_payload jsonb, p_reason text
) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = pg_catalog AS $$
  SELECT eut_knowledge.admin_write(p_entry_id,p_expected_revision,p_kind,p_slug,p_action,p_payload,p_reason);
$$;
CREATE FUNCTION public.eut_admin_knowledge_read(p_entry_id uuid, p_limit integer, p_offset integer)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog AS $$
  SELECT eut_knowledge.admin_read(p_entry_id,p_limit,p_offset);
$$;
REVOKE ALL ON FUNCTION public.eut_admin_knowledge_write(uuid,integer,text,text,text,jsonb,text),
  public.eut_admin_knowledge_read(uuid,integer,integer) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.eut_admin_knowledge_write(uuid,integer,text,text,text,jsonb,text),
  public.eut_admin_knowledge_read(uuid,integer,integer) TO authenticated;
COMMIT;
