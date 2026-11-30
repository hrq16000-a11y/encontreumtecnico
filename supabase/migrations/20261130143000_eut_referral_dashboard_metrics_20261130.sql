-- EUT P3: consented, privacy-minimized invitation visits and real dashboard metrics.
-- Stacked on P2 PR #664 and ultimately on migration-history PR #595.
-- Candidate only: do not apply to the production database until the parent
-- migration chain, backup and rollout/rollback have been approved.
BEGIN;

CREATE TABLE IF NOT EXISTS public.eut_technician_invite_clicks (
  inviter_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  clicked_on date NOT NULL,
  visitor_hash text NOT NULL CHECK (visitor_hash ~ '^[0-9a-f]{32}$'),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT eut_technician_invite_clicks_daily_unique
    PRIMARY KEY (inviter_user_id, clicked_on, visitor_hash)
);

CREATE INDEX IF NOT EXISTS eut_technician_invite_clicks_owner_time_idx
  ON public.eut_technician_invite_clicks (inviter_user_id, created_at DESC);

ALTER TABLE public.eut_technician_invite_clicks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.eut_technician_invite_clicks FROM PUBLIC, anon, authenticated, service_role;

COMMENT ON TABLE public.eut_technician_invite_clicks IS
  'Visitas únicas consentidas por convite/dia; armazena hash diário não reversível, sem IP, user-agent ou dados de contato; limite 10 mil por indicador/dia; retenção de 90 dias.';

CREATE OR REPLACE FUNCTION public.eut_record_technician_invite_click(
  _code text,
  _visitor_token uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  v_inviter uuid;
  v_daily_count integer := 0;
  v_now timestamptz := clock_timestamp();
  v_day date := (timezone('UTC', v_now))::date;
BEGIN
  -- The browser calls this RPC only after explicit analytics consent.
  -- Return the same response for unknown codes to prevent code enumeration.
  IF _code IS NULL OR _code !~ '^[0-9a-f]{32}$' OR _visitor_token IS NULL THEN
    RETURN true;
  END IF;

  SELECT c.technician_user_id INTO v_inviter
  FROM public.eut_technician_invite_codes c
  WHERE c.code = _code;

  IF v_inviter IS NULL OR auth.uid() = v_inviter THEN
    RETURN true;
  END IF;

  -- Serialize by inviter/day to bound anonymous writes; one browser/day is
  -- counted once and the daily ceiling limits token-rotation abuse.
  PERFORM pg_advisory_xact_lock(hashtextextended(v_inviter::text || ':' || v_day::text, 0));

  IF EXISTS (
    SELECT 1 FROM public.eut_technician_invite_clicks
    WHERE inviter_user_id = v_inviter
      AND clicked_on = v_day
      AND visitor_hash = md5(_visitor_token::text || ':' || v_inviter::text || ':' || v_day::text)
  ) THEN
    RETURN true;
  END IF;

  SELECT count(*)::integer INTO v_daily_count
  FROM public.eut_technician_invite_clicks
  WHERE inviter_user_id = v_inviter AND clicked_on = v_day;

  IF v_daily_count >= 10000 THEN RETURN true; END IF;

  INSERT INTO public.eut_technician_invite_clicks
    (inviter_user_id, clicked_on, visitor_hash, created_at)
  VALUES (
    v_inviter,
    v_day,
    md5(_visitor_token::text || ':' || v_inviter::text || ':' || v_day::text),
    v_now
  )
  ON CONFLICT (inviter_user_id, clicked_on, visitor_hash) DO NOTHING;

  RETURN true;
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
  v_clicks_30d integer := 0;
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

  SELECT count(*)::integer INTO v_clicks_30d
  FROM public.eut_technician_invite_clicks
  WHERE inviter_user_id = v_user
    AND created_at >= v_now - interval '30 days';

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
    'invite_clicks_30d', v_clicks_30d,
    'program_effective_at', v_effective_at,
    'confirmed_referrals', v_confirmed,
    'completed_groups', v_completed_groups,
    'progress_in_group', v_progress,
    'remaining_to_next_reward', v_remaining,
    'benefits', v_benefits
  );
END;
$function$;


REVOKE ALL ON FUNCTION public.eut_record_technician_invite_click(text, uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.eut_record_technician_invite_click(text, uuid) TO anon, authenticated;

-- Retain only 90 days of pseudonymous, daily-deduplicated invitation visits.
DO $cron$
DECLARE
  v_job_id bigint;
BEGIN
  IF to_regclass('cron.job') IS NOT NULL
     AND to_regprocedure('cron.schedule(text, text, text)') IS NOT NULL
     AND to_regprocedure('cron.unschedule(bigint)') IS NOT NULL THEN
    EXECUTE 'SELECT jobid FROM cron.job WHERE jobname = $1'
      INTO v_job_id USING 'eut-referral-click-retention';
    IF v_job_id IS NOT NULL THEN
      EXECUTE 'SELECT cron.unschedule($1)' USING v_job_id;
    END IF;
    EXECUTE $schedule$
      SELECT cron.schedule(
        'eut-referral-click-retention',
        '15 3 * * *',
        'DELETE FROM public.eut_technician_invite_clicks WHERE clicked_on < (timezone(''UTC'', now())::date - 90);'
      )
    $schedule$;
  END IF;
END
$cron$;

COMMIT;
