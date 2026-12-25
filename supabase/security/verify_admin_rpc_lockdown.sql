-- Read-only post-deployment security verification for Supabase SQL Editor.
-- Execute AFTER applying 20261212000000_close_legacy_admin_rpc_escalation.sql.
-- Fails loudly when a legacy admin escalation function or anonymous execute remains.
-- Does not alter user data or permissions.

DO $$
DECLARE
  bad text;
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'set_user_admin_role'
  ) THEN
    RAISE EXCEPTION 'SECURITY FAIL: legacy public.set_user_admin_role still exists';
  END IF;

  SELECT string_agg(p.oid::regprocedure::text, ', ')
  INTO bad
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname IN ('get_admin_all_users', 'get_admin_database_metrics', 'set_profile_role')
    AND has_function_privilege('anon', p.oid, 'EXECUTE');

  IF bad IS NOT NULL THEN
    RAISE EXCEPTION 'SECURITY FAIL: anon may execute privileged RPC: %', bad;
  END IF;

  IF to_regprocedure('public.get_admin_all_users()') IS NULL
     OR to_regprocedure('public.get_admin_database_metrics()') IS NULL
     OR to_regprocedure('public.set_profile_role(uuid,text,text)') IS NULL THEN
    RAISE EXCEPTION 'SECURITY FAIL: expected protected RPC missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = 'profiles' AND c.relrowsecurity
  ) THEN
    RAISE EXCEPTION 'SECURITY FAIL: public.profiles RLS not enabled';
  END IF;

  RAISE NOTICE 'PASS: legacy RPC absent, anon privileged RPC blocked, profiles RLS enabled';
END $$;

-- Inspect remaining profile UPDATE policies. Normal users must not be able
-- to modify their own profile role; 20261108010000 migration adds this guard.
SELECT policyname, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'profiles' AND cmd = 'UPDATE'
ORDER BY policyname;

-- Inspect exact exposed privileged routines and permissions.
SELECT p.oid::regprocedure AS routine,
       p.prosecdef AS security_definer,
       has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_execute,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated_execute
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN ('set_user_admin_role', 'get_admin_all_users', 'get_admin_database_metrics', 'set_profile_role')
ORDER BY routine::text;
