-- EUT P2: audited referral benefits, 3 confirmed registrations / 7 days + 24 hours.
-- This migration is intentionally stacked on the recovered migration-history PR #595.
-- It is NOT applied to the production Supabase project by this commit.
BEGIN;

CREATE TABLE IF NOT EXISTS public.eut_referral_program_config (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton IS TRUE),
  effective_at timestamptz NOT NULL
);

INSERT INTO public.eut_referral_program_config (singleton, effective_at)
VALUES (true, clock_timestamp())
ON CONFLICT (singleton) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.eut_referral_benefits (
  benefit_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  beneficiary_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  benefit_type text NOT NULL CHECK (benefit_type IN ('inviter_7d', 'invitee_24h', 'legacy_preserved')),
  sequence_number integer NOT NULL CHECK (sequence_number > 0),
  source_invited_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  granted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  starts_at timestamptz,
  expires_at timestamptz,
  revoked_at timestamptz,
  CONSTRAINT eut_referral_benefits_unique_sequence
    UNIQUE (beneficiary_user_id, benefit_type, sequence_number),
  CONSTRAINT eut_referral_benefits_valid_window CHECK (
    (benefit_type = 'legacy_preserved' AND starts_at IS NOT NULL AND expires_at IS NULL)
    OR
    (benefit_type <> 'legacy_preserved' AND (
      (starts_at IS NULL AND expires_at IS NULL)
      OR (starts_at IS NOT NULL AND expires_at IS NOT NULL AND expires_at > starts_at)
    ))
  )
);

CREATE TABLE IF NOT EXISTS public.eut_referral_benefit_events (
  event_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  benefit_id uuid REFERENCES public.eut_referral_benefits(benefit_id) ON DELETE SET NULL,
  beneficiary_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  event_type text NOT NULL CHECK (event_type IN ('granted', 'scheduled', 'legacy_preserved', 'revoked')),
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object')
);

CREATE INDEX IF NOT EXISTS eut_referral_benefits_user_window_idx
  ON public.eut_referral_benefits (beneficiary_user_id, starts_at, expires_at)
  WHERE revoked_at IS NULL;

CREATE INDEX IF NOT EXISTS eut_referral_benefit_events_benefit_time_idx
  ON public.eut_referral_benefit_events (benefit_id, occurred_at DESC);

CREATE INDEX IF NOT EXISTS eut_technician_referrals_inviter_cutover_idx
  ON public.eut_technician_referrals (inviter_user_id, invited_at, invited_user_id);

ALTER TABLE public.eut_referral_program_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eut_referral_benefits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eut_referral_benefit_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.eut_referral_program_config FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.eut_referral_benefits FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.eut_referral_benefit_events FROM PUBLIC, anon, authenticated;

COMMENT ON TABLE public.eut_referral_program_config IS
  'Configuração privada e imutável do corte temporal do programa de indicação 3/7/1.';
COMMENT ON TABLE public.eut_referral_benefits IS
  'Ledger privado e idempotente de benefícios temporários; nunca expor identidade do convidado.';
COMMENT ON TABLE public.eut_referral_benefit_events IS
  'Auditoria append-only de concessão, ativação e preservação histórica de benefícios.';

CREATE OR REPLACE FUNCTION public.eut_referral_benefit_events_immutable()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog'
AS $function$
BEGIN
  -- Permit only referential SET NULL actions during account/benefit deletion.
  IF pg_trigger_depth() > 1 AND TG_OP = 'UPDATE' THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'referral benefit events are append-only';
END;
$function$;

DROP TRIGGER IF EXISTS eut_referral_benefit_events_immutable_trg
  ON public.eut_referral_benefit_events;
CREATE TRIGGER eut_referral_benefit_events_immutable_trg
  BEFORE UPDATE OR DELETE ON public.eut_referral_benefit_events
  FOR EACH ROW EXECUTE FUNCTION public.eut_referral_benefit_events_immutable();

CREATE OR REPLACE FUNCTION public.eut_schedule_referral_benefits(_beneficiary_user_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  v_technician_id uuid;
  v_now timestamptz;
  v_benefit record;
  v_duration interval;
  v_expires_at timestamptz;
BEGIN
  IF _beneficiary_user_id IS NULL THEN RETURN 0; END IF;

  -- One private program-row lock serializes reward transitions and milestone
  -- counting. Referral volume is low; correctness and idempotency take priority.
  PERFORM 1
    FROM public.eut_referral_program_config
    WHERE singleton IS TRUE
    FOR UPDATE;
  IF NOT FOUND THEN RETURN 0; END IF;
  v_now := clock_timestamp();

  SELECT t.id INTO v_technician_id
  FROM public.technicians t
  WHERE t.user_id = _beneficiary_user_id
  ORDER BY t.created_at ASC, t.id ASC
  LIMIT 1;

  IF v_technician_id IS NULL
     OR NOT eut_visibility.eut_public_technician_eligible(v_technician_id) THEN
    RETURN 0;
  END IF;

  -- Never overlap benefit windows. A preserved legacy highlight also blocks
  -- timed credits because the old benefit remains valid without an expiry.
  IF EXISTS (
    SELECT 1
    FROM public.eut_referral_benefits b
    WHERE b.beneficiary_user_id = _beneficiary_user_id
      AND b.revoked_at IS NULL
      AND b.starts_at IS NOT NULL
      AND b.starts_at <= v_now
      AND (b.expires_at IS NULL OR b.expires_at > v_now)
  ) THEN
    RETURN 0;
  END IF;

  SELECT b.benefit_id, b.benefit_type, b.sequence_number
  INTO v_benefit
  FROM public.eut_referral_benefits b
  WHERE b.beneficiary_user_id = _beneficiary_user_id
    AND b.revoked_at IS NULL
    AND b.starts_at IS NULL
    AND b.benefit_type IN ('inviter_7d', 'invitee_24h')
  ORDER BY b.granted_at, b.sequence_number, b.benefit_id
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN RETURN 0; END IF;

  v_duration := CASE
    WHEN v_benefit.benefit_type = 'inviter_7d' THEN interval '7 days'
    ELSE interval '24 hours'
  END;
  v_expires_at := v_now + v_duration;

  UPDATE public.eut_referral_benefits
  SET starts_at = v_now, expires_at = v_expires_at
  WHERE benefit_id = v_benefit.benefit_id;

  INSERT INTO public.eut_referral_benefit_events
    (benefit_id, beneficiary_user_id, event_type, occurred_at, metadata)
  VALUES (
    v_benefit.benefit_id,
    _beneficiary_user_id,
    'scheduled',
    v_now,
    jsonb_build_object(
      'benefit_type', v_benefit.benefit_type,
      'sequence_number', v_benefit.sequence_number,
      'starts_at', v_now,
      'expires_at', v_expires_at
    )
  );

  RETURN 1;
END;
$function$;

CREATE OR REPLACE FUNCTION public.eut_process_referral_benefits()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  v_user_id uuid;
  v_scheduled integer;
  v_total integer := 0;
BEGIN
  -- Bounded cron sweep: activate one queued benefit only when its beneficiary
  -- is currently eligible and has no active/legacy benefit window.
  FOR v_user_id IN
    SELECT DISTINCT b.beneficiary_user_id
    FROM public.eut_referral_benefits b
    JOIN public.technicians t ON t.user_id = b.beneficiary_user_id
    WHERE b.revoked_at IS NULL
      AND b.starts_at IS NULL
      AND b.benefit_type IN ('inviter_7d', 'invitee_24h')
      AND eut_visibility.eut_public_technician_eligible(t.id)
      AND NOT EXISTS (
        SELECT 1
        FROM public.eut_referral_benefits active
        WHERE active.beneficiary_user_id = b.beneficiary_user_id
          AND active.revoked_at IS NULL
          AND active.starts_at IS NOT NULL
          AND active.starts_at <= clock_timestamp()
          AND (active.expires_at IS NULL OR active.expires_at > clock_timestamp())
      )
    ORDER BY b.beneficiary_user_id
    LIMIT 250
  LOOP
    v_scheduled := public.eut_schedule_referral_benefits(v_user_id);
    v_total := v_total + v_scheduled;
  END LOOP;

  RETURN v_total;
END;
$function$;

CREATE OR REPLACE FUNCTION public.eut_grant_referral_benefits(
  _inviter_user_id uuid,
  _invited_user_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  v_effective_at timestamptz;
  v_confirmed integer := 0;
  v_groups integer := 0;
  v_group_number integer;
  v_source_invited_user_id uuid;
  v_benefit_id uuid;
BEGIN
  IF _inviter_user_id IS NULL OR _invited_user_id IS NULL
     OR _inviter_user_id = _invited_user_id THEN
    RETURN;
  END IF;

  PERFORM 1
    FROM public.eut_referral_program_config
    WHERE singleton IS TRUE
    FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;

  SELECT effective_at INTO v_effective_at
  FROM public.eut_referral_program_config
  WHERE singleton IS TRUE;

  IF NOT EXISTS (
    SELECT 1
    FROM public.eut_technician_referrals r
    WHERE r.inviter_user_id = _inviter_user_id
      AND r.invited_user_id = _invited_user_id
      AND r.invited_at >= v_effective_at
  ) THEN
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM auth.users u
    JOIN public.user_roles ur
      ON ur.user_id = u.id
     AND ur.role = 'tecnico'::public.app_role
    WHERE u.id = _invited_user_id
      AND u.email_confirmed_at IS NOT NULL
  ) OR NOT EXISTS (
    SELECT 1
    FROM public.technicians t
    WHERE t.user_id = _invited_user_id
      AND t.created_at >= v_effective_at
  ) OR NOT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = _inviter_user_id
      AND ur.role = 'tecnico'::public.app_role
  ) THEN
    RETURN;
  END IF;

  v_benefit_id := NULL;
  INSERT INTO public.eut_referral_benefits
    (beneficiary_user_id, benefit_type, sequence_number, source_invited_user_id)
  VALUES
    (_invited_user_id, 'invitee_24h', 1, NULL)
  ON CONFLICT (beneficiary_user_id, benefit_type, sequence_number) DO NOTHING
  RETURNING benefit_id INTO v_benefit_id;

  IF v_benefit_id IS NOT NULL THEN
    INSERT INTO public.eut_referral_benefit_events
      (benefit_id, beneficiary_user_id, event_type, metadata)
    VALUES (
      v_benefit_id,
      _invited_user_id,
      'granted',
      jsonb_build_object('benefit_type', 'invitee_24h', 'duration_hours', 24)
    );
  END IF;

  SELECT count(DISTINCT r.invited_user_id)::integer INTO v_confirmed
  FROM public.eut_technician_referrals r
  JOIN auth.users u
    ON u.id = r.invited_user_id
   AND u.email_confirmed_at IS NOT NULL
  JOIN public.user_roles ur
    ON ur.user_id = r.invited_user_id
   AND ur.role = 'tecnico'::public.app_role
  JOIN public.technicians t
    ON t.user_id = r.invited_user_id
   AND t.created_at >= v_effective_at
  WHERE r.inviter_user_id = _inviter_user_id
    AND r.invited_at >= v_effective_at
    AND r.invited_user_id <> _inviter_user_id;

  v_groups := v_confirmed / 3;

  IF v_groups > 0 THEN
    FOR v_group_number IN 1..v_groups LOOP
      SELECT grouped.invited_user_id INTO v_source_invited_user_id
      FROM (
        SELECT
          r.invited_user_id,
          row_number() OVER (ORDER BY r.invited_at, r.invited_user_id) AS position
        FROM public.eut_technician_referrals r
        JOIN auth.users u
          ON u.id = r.invited_user_id
         AND u.email_confirmed_at IS NOT NULL
        JOIN public.user_roles ur
          ON ur.user_id = r.invited_user_id
         AND ur.role = 'tecnico'::public.app_role
        JOIN public.technicians t
          ON t.user_id = r.invited_user_id
         AND t.created_at >= v_effective_at
        WHERE r.inviter_user_id = _inviter_user_id
          AND r.invited_at >= v_effective_at
          AND r.invited_user_id <> _inviter_user_id
      ) grouped
      WHERE grouped.position = v_group_number * 3;

      v_benefit_id := NULL;
      INSERT INTO public.eut_referral_benefits
        (beneficiary_user_id, benefit_type, sequence_number, source_invited_user_id)
      VALUES
        (_inviter_user_id, 'inviter_7d', v_group_number, v_source_invited_user_id)
      ON CONFLICT (beneficiary_user_id, benefit_type, sequence_number) DO NOTHING
      RETURNING benefit_id INTO v_benefit_id;

      IF v_benefit_id IS NOT NULL THEN
        INSERT INTO public.eut_referral_benefit_events
          (benefit_id, beneficiary_user_id, event_type, metadata)
        VALUES (
          v_benefit_id,
          _inviter_user_id,
          'granted',
          jsonb_build_object(
            'benefit_type', 'inviter_7d',
            'sequence_number', v_group_number,
            'confirmed_referrals', v_confirmed,
            'duration_days', 7
          )
        );
      END IF;
    END LOOP;
  END IF;

  PERFORM public.eut_schedule_referral_benefits(_inviter_user_id);
  PERFORM public.eut_schedule_referral_benefits(_invited_user_id);
END;
$function$;

CREATE OR REPLACE FUNCTION public.eut_referral_benefits_sync_technician()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  v_inviter uuid;
BEGIN
  IF NEW.user_id IS NULL THEN RETURN NEW; END IF;

  SELECT r.inviter_user_id INTO v_inviter
  FROM public.eut_technician_referrals r
  WHERE r.invited_user_id = NEW.user_id;

  IF v_inviter IS NOT NULL THEN
    PERFORM public.eut_grant_referral_benefits(v_inviter, NEW.user_id);
  END IF;
  PERFORM public.eut_schedule_referral_benefits(NEW.user_id);

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.eut_referral_benefits_sync_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  v_inviter uuid;
BEGIN
  IF NEW.role <> 'tecnico'::public.app_role THEN RETURN NEW; END IF;

  SELECT r.inviter_user_id INTO v_inviter
  FROM public.eut_technician_referrals r
  WHERE r.invited_user_id = NEW.user_id;

  IF v_inviter IS NOT NULL THEN
    PERFORM public.eut_grant_referral_benefits(v_inviter, NEW.user_id);
  END IF;
  PERFORM public.eut_schedule_referral_benefits(NEW.user_id);

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.eut_referral_benefits_sync_contact()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  v_user_id uuid;
  v_inviter uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.eut_schedule_referral_benefits(OLD.user_id);
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.user_id IS DISTINCT FROM NEW.user_id THEN
    PERFORM public.eut_schedule_referral_benefits(OLD.user_id);
  END IF;

  v_user_id := NEW.user_id;
  SELECT r.inviter_user_id INTO v_inviter
  FROM public.eut_technician_referrals r
  WHERE r.invited_user_id = v_user_id;

  IF v_inviter IS NOT NULL THEN
    PERFORM public.eut_grant_referral_benefits(v_inviter, v_user_id);
  END IF;
  PERFORM public.eut_schedule_referral_benefits(v_user_id);

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS eut_referral_benefits_sync_technician_trg ON public.technicians;
CREATE TRIGGER eut_referral_benefits_sync_technician_trg
  AFTER INSERT OR UPDATE OF user_id, status, created_at
  ON public.technicians
  FOR EACH ROW EXECUTE FUNCTION public.eut_referral_benefits_sync_technician();

DROP TRIGGER IF EXISTS eut_referral_benefits_sync_role_trg ON public.user_roles;
CREATE TRIGGER eut_referral_benefits_sync_role_trg
  AFTER INSERT OR UPDATE OF role
  ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.eut_referral_benefits_sync_role();

DROP TRIGGER IF EXISTS eut_referral_benefits_sync_contact_trg
  ON public.eut_technician_private_contacts;
CREATE TRIGGER eut_referral_benefits_sync_contact_trg
  AFTER INSERT OR UPDATE OR DELETE
  ON public.eut_technician_private_contacts
  FOR EACH ROW EXECUTE FUNCTION public.eut_referral_benefits_sync_contact();

CREATE OR REPLACE FUNCTION public.eut_accept_technician_invite(_code text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_inviter uuid;
  v_prior uuid;
  v_inserted integer := 0;
BEGIN
  IF v_user IS NULL OR eut_migration.confirmed_current_email() IS NULL
     OR NOT EXISTS (
       SELECT 1 FROM public.user_roles r
       WHERE r.user_id = v_user AND r.role = 'tecnico'::public.app_role
     ) THEN
    RAISE EXCEPTION 'confirmed technician account required';
  END IF;

  IF _code IS NULL OR _code !~ '^[0-9a-f]{32}$' THEN
    RETURN 'codigo_invalido';
  END IF;

  -- Preserve the existing 30-day anti-retroactive-attribution guard.
  IF NOT EXISTS (
    SELECT 1 FROM auth.users u
    WHERE u.id = v_user AND u.created_at >= now() - interval '30 days'
  ) THEN
    RETURN 'prazo_encerrado';
  END IF;

  -- Serialize acceptances against one inviter code before assigning a milestone.
  SELECT c.technician_user_id INTO v_inviter
  FROM public.eut_technician_invite_codes c
  WHERE c.code = _code
  FOR UPDATE;

  IF v_inviter IS NULL THEN RETURN 'codigo_invalido'; END IF;
  IF v_inviter = v_user THEN RETURN 'autoindicacao_bloqueada'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.user_roles r
    WHERE r.user_id = v_inviter AND r.role = 'tecnico'::public.app_role
  ) THEN
    RETURN 'codigo_indisponivel';
  END IF;

  SELECT inviter_user_id INTO v_prior
  FROM public.eut_technician_referrals
  WHERE invited_user_id = v_user;

  IF v_prior IS NOT NULL THEN
    RETURN CASE WHEN v_prior = v_inviter
      THEN 'ja_registrado' ELSE 'convite_ja_vinculado' END;
  END IF;

  INSERT INTO public.eut_technician_referrals (invited_user_id, inviter_user_id)
  VALUES (v_user, v_inviter)
  ON CONFLICT (invited_user_id) DO NOTHING;
  GET DIAGNOSTICS v_inserted = ROW_COUNT;

  SELECT inviter_user_id INTO v_prior
  FROM public.eut_technician_referrals
  WHERE invited_user_id = v_user;

  IF v_prior = v_inviter THEN
    PERFORM public.eut_grant_referral_benefits(v_inviter, v_user);
    RETURN CASE WHEN v_inserted = 1 THEN 'registrado' ELSE 'ja_registrado' END;
  END IF;

  RETURN 'convite_ja_vinculado';
END;
$function$;

CREATE OR REPLACE FUNCTION public.eut_my_referral_dashboard()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_code text;
  v_invited integer := 0;
  v_public_profiles integer := 0;
  v_confirmed integer := 0;
  v_completed_groups integer := 0;
  v_progress integer := 0;
  v_remaining integer := 3;
  v_published boolean := false;
  v_public_eligible boolean := false;
  v_online boolean := false;
  v_effective_at timestamptz;
  v_now timestamptz;
  v_benefits jsonb := '[]'::jsonb;
BEGIN
  IF v_user IS NULL OR eut_migration.confirmed_current_email() IS NULL
     OR NOT EXISTS (
       SELECT 1 FROM public.user_roles r
       WHERE r.user_id = v_user AND r.role = 'tecnico'::public.app_role
     ) THEN
    RAISE EXCEPTION 'confirmed technician account required';
  END IF;

  PERFORM public.eut_schedule_referral_benefits(v_user);
  v_now := clock_timestamp();

  INSERT INTO public.eut_technician_invite_codes (technician_user_id, code)
  VALUES (v_user, replace(gen_random_uuid()::text, '-', ''))
  ON CONFLICT (technician_user_id) DO NOTHING;

  SELECT code INTO v_code
  FROM public.eut_technician_invite_codes
  WHERE technician_user_id = v_user;

  SELECT effective_at INTO v_effective_at
  FROM public.eut_referral_program_config
  WHERE singleton IS TRUE;

  SELECT count(*)::integer,
         count(t.id) FILTER (WHERE t.status = 'aprovado'::public.approval_status)::integer
  INTO v_invited, v_public_profiles
  FROM public.eut_technician_referrals r
  LEFT JOIN public.technicians t ON t.user_id = r.invited_user_id
  WHERE r.inviter_user_id = v_user;

  SELECT EXISTS (
    SELECT 1 FROM public.technicians t
    WHERE t.user_id = v_user AND t.status = 'aprovado'::public.approval_status
  ) INTO v_published;

  SELECT EXISTS (
    SELECT 1 FROM public.technicians t
    WHERE t.user_id = v_user
      AND eut_visibility.eut_public_technician_eligible(t.id)
  ) INTO v_public_eligible;

  SELECT EXISTS (
    SELECT 1 FROM public.eut_technician_presence p
    WHERE p.user_id = v_user AND p.available
      AND p.last_seen_at > now() - interval '3 minutes'
      AND v_public_eligible
  ) INTO v_online;

  SELECT count(DISTINCT r.invited_user_id)::integer INTO v_confirmed
  FROM public.eut_technician_referrals r
  JOIN auth.users u
    ON u.id = r.invited_user_id
   AND u.email_confirmed_at IS NOT NULL
  JOIN public.user_roles ur
    ON ur.user_id = r.invited_user_id
   AND ur.role = 'tecnico'::public.app_role
  JOIN public.technicians t
    ON t.user_id = r.invited_user_id
   AND t.created_at >= v_effective_at
  WHERE r.inviter_user_id = v_user
    AND r.invited_at >= v_effective_at
    AND r.invited_user_id <> v_user;

  v_completed_groups := v_confirmed / 3;
  v_progress := mod(v_confirmed, 3);
  v_remaining := CASE WHEN v_progress = 0 THEN 3 ELSE 3 - v_progress END;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'type', b.benefit_type,
        'sequence', b.sequence_number,
        'granted_at', b.granted_at,
        'starts_at', b.starts_at,
        'expires_at', b.expires_at,
        'status', CASE
          WHEN b.revoked_at IS NOT NULL THEN 'revoked'
          WHEN b.starts_at IS NULL THEN 'available'
          WHEN b.starts_at > v_now THEN 'scheduled'
          WHEN b.expires_at IS NULL OR b.expires_at > v_now THEN 'active'
          ELSE 'expired'
        END
      )
      ORDER BY b.granted_at, b.sequence_number
    ),
    '[]'::jsonb
  )
  INTO v_benefits
  FROM public.eut_referral_benefits b
  WHERE b.beneficiary_user_id = v_user;

  RETURN jsonb_build_object(
    'code', v_code,
    'invited_accounts', v_invited,
    'invited_public_profiles', v_public_profiles,
    'profile_published', v_published,
    'profile_public_eligible', v_public_eligible,
    'online_recent', v_online,
    'program_effective_at', v_effective_at,
    'confirmed_referrals', v_confirmed,
    'completed_groups', v_completed_groups,
    'progress_in_group', v_progress,
    'remaining_to_next_reward', v_remaining,
    'benefits', v_benefits
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.eut_public_referral_highlights(_technician_ids uuid[])
RETURNS TABLE (technician_id uuid)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog'
AS $function$
  -- Pure public read: activation is performed only by authenticated dashboard
  -- refresh or trusted profile/role/contact triggers, never by anonymous visitors.
  SELECT t.id AS technician_id
  FROM public.technicians t
  WHERE _technician_ids IS NOT NULL
    AND cardinality(_technician_ids) BETWEEN 1 AND 200
    AND t.id = ANY(_technician_ids)
    AND eut_visibility.eut_public_technician_eligible(t.id)
    AND EXISTS (
      SELECT 1 FROM public.eut_referral_benefits b
      WHERE b.beneficiary_user_id = t.user_id
        AND b.revoked_at IS NULL
        AND b.starts_at IS NOT NULL
        AND b.starts_at <= now()
        AND (b.expires_at IS NULL OR b.expires_at > now())
    )
  ORDER BY t.id;
$function$;

-- Preserve only users who already qualified under the legacy two-approved-
-- invitee rule at the cutover. New referrals never use the legacy threshold.
INSERT INTO public.eut_referral_benefits
  (beneficiary_user_id, benefit_type, sequence_number, granted_at, starts_at, expires_at)
SELECT
  inviter.user_id,
  'legacy_preserved',
  1,
  cfg.effective_at,
  cfg.effective_at,
  NULL
FROM public.technicians inviter
JOIN public.eut_technician_referrals attribution
  ON attribution.inviter_user_id = inviter.user_id
JOIN public.technicians invited
  ON invited.user_id = attribution.invited_user_id
 AND invited.status = 'aprovado'::public.approval_status
CROSS JOIN public.eut_referral_program_config cfg
WHERE cfg.singleton IS TRUE
  AND inviter.status = 'aprovado'::public.approval_status
GROUP BY inviter.user_id, cfg.effective_at
HAVING count(DISTINCT invited.id) >= 2
ON CONFLICT (beneficiary_user_id, benefit_type, sequence_number) DO NOTHING;

INSERT INTO public.eut_referral_benefit_events
  (benefit_id, beneficiary_user_id, event_type, occurred_at, metadata)
SELECT
  b.benefit_id,
  b.beneficiary_user_id,
  'legacy_preserved',
  b.granted_at,
  jsonb_build_object('benefit_type', 'legacy_preserved', 'reason', 'qualified_before_3_7_1_cutover')
FROM public.eut_referral_benefits b
WHERE b.benefit_type = 'legacy_preserved'
  AND NOT EXISTS (
    SELECT 1
    FROM public.eut_referral_benefit_events e
    WHERE e.benefit_id = b.benefit_id
      AND e.event_type = 'legacy_preserved'
  );

REVOKE ALL ON FUNCTION public.eut_referral_benefit_events_immutable() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.eut_schedule_referral_benefits(uuid) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.eut_process_referral_benefits() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.eut_grant_referral_benefits(uuid, uuid) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.eut_referral_benefits_sync_technician() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.eut_referral_benefits_sync_role() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.eut_referral_benefits_sync_contact() FROM PUBLIC, anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.eut_accept_technician_invite(text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.eut_accept_technician_invite(text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.eut_my_referral_dashboard() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.eut_my_referral_dashboard() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.eut_public_referral_highlights(uuid[]) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.eut_public_referral_highlights(uuid[]) TO anon, authenticated, service_role;

-- Supabase production has pg_cron. Keep migration replay portable when the
-- extension is absent in local/CI, but schedule the server-only processor when
-- cron is available. A minute cadence activates the next benefit at the first
-- eligible instant after the previous window expires.
DO $cron$
BEGIN
  IF to_regclass('cron.job') IS NOT NULL
     AND to_regprocedure('cron.schedule(text, text, text)') IS NOT NULL THEN
    EXECUTE $cmd$
      SELECT cron.schedule(
        'eut-referral-benefit-activation',
        '* * * * *',
        'SELECT public.eut_process_referral_benefits();'
      )
    $cmd$;
  END IF;
END
$cron$;

COMMIT;
