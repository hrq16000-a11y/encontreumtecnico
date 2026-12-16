-- Local-only assertion: the complete versioned migration history supplies these objects.
-- Do not recreate schemas, tables or simplified RPCs here; tests exercise real migrations.
\set ON_ERROR_STOP on
DO $otp_bootstrap$
BEGIN
  IF to_regnamespace('eut_migration') IS NULL
     OR to_regnamespace('eut_moderation') IS NULL
     OR to_regclass('eut_moderation.blocked_accounts') IS NULL
     OR to_regclass('eut_moderation.blocked_phones') IS NULL
     OR to_regclass('public.eut_technician_private_contacts') IS NULL
     OR to_regprocedure('public.eut_account_operational()') IS NULL
     OR to_regclass('public.eut_admin_management_log') IS NULL THEN
    RAISE EXCEPTION 'Versioned migration schema incomplete; do not fabricate OTP dependencies';
  END IF;
END
$otp_bootstrap$;
