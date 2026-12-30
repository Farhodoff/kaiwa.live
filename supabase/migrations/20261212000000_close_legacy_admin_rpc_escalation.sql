-- Emergency hardening: remove legacy anonymous admin escalation paths.
-- All authorization is role-based through public.profiles and auth.uid().

BEGIN;

-- Drop every overload of the legacy function. It treated auth.uid() IS NULL as
-- privileged and was granted to anon. set_profile_role() is the only role
-- mutation RPC.
DO $$
DECLARE
  fn text;
BEGIN
  FOR fn IN
    SELECT p.oid::regprocedure::text
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'set_user_admin_role'
  LOOP
    EXECUTE 'DROP FUNCTION IF EXISTS ' || fn;
  END LOOP;
END $$;

DROP FUNCTION IF EXISTS public.set_user_admin_role(uuid, text, boolean, text);

-- Rebuild the user aggregation RPC with a mandatory server-side admin check.
DROP FUNCTION IF EXISTS public.get_admin_all_users();
CREATE FUNCTION public.get_admin_all_users()
RETURNS TABLE (
  id uuid,
  email text,
  full_name text,
  role text,
  tier text,
  ai_credits integer,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  admin_assigned_by text,
  admin_assigned_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin permission required' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    u.id,
    u.email::text,
    coalesce(p.full_name, u.raw_user_meta_data->>'full_name', split_part(u.email, '@', 1))::text,
    coalesce(p.role, 'user')::text,
    coalesce(s.tier, 'free')::text,
    coalesce(s.ai_credits, 0)::integer,
    u.created_at,
    u.last_sign_in_at,
    p.admin_assigned_by::text,
    p.admin_assigned_at
  FROM auth.users u
  LEFT JOIN public.profiles p ON p.id = u.id
  LEFT JOIN public.user_subscriptions s ON s.id = u.id
  ORDER BY u.created_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.get_admin_all_users() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_all_users() TO authenticated, service_role;

-- Rebuild database metrics with the same mandatory admin check. Dynamic SQL is
-- used so optional feature tables may be absent without breaking the dashboard.
CREATE OR REPLACE FUNCTION public.get_admin_database_metrics()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  result jsonb := '{}'::jsonb;
  item record;
  count_value bigint;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin permission required' USING ERRCODE = '42501';
  END IF;

  FOR item IN
    SELECT * FROM (VALUES
      ('flashcards', 'flashcards_count'),
      ('study_sessions', 'study_sessions_count'),
      ('speaking_sessions', 'speaking_sessions_count'),
      ('speaking_coach_sessions', 'speaking_coach_sessions_count'),
      ('ai_coach_sessions', 'ai_coach_sessions_count'),
      ('speaking_errors', 'speaking_errors_count'),
      ('speaking_vocabularies', 'speaking_vocabularies_count'),
      ('diagnostic_results', 'diagnostic_results_count'),
      ('learning_goals', 'learning_goals_count'),
      ('profiles', 'profiles_count'),
      ('global_flashcard_overrides', 'global_flashcard_overrides_count'),
      ('ielts_writing_history', 'writing_history_count'),
      ('mock_exams_history', 'mock_exams_history_count'),
      ('custom_kanji', 'custom_kanji_count'),
      ('custom_grammar', 'custom_grammar_count'),
      ('custom_quiz_questions', 'custom_quiz_questions_count')
    ) AS metrics(table_name, result_key)
  LOOP
    count_value := 0;
    IF to_regclass(format('public.%I', item.table_name)) IS NOT NULL THEN
      EXECUTE format('SELECT count(*) FROM public.%I', item.table_name) INTO count_value;
    END IF;
    result := result || jsonb_build_object(item.result_key, count_value);
  END LOOP;

  RETURN result;
END;
$$;

REVOKE ALL ON FUNCTION public.get_admin_database_metrics() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_database_metrics() TO authenticated, service_role;

-- Session dump RPC previously had no admin check and was executable by anon.
CREATE OR REPLACE FUNCTION public.get_admin_all_sessions()
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  _result JSON;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin permission required' USING ERRCODE = '42501';
  END IF;

  SELECT json_build_object(
    'study_sessions', COALESCE((SELECT json_agg(s) FROM (SELECT * FROM public.study_sessions ORDER BY created_at DESC LIMIT 500) s), '[]'::json),
    'speaking_sessions', COALESCE((SELECT json_agg(s) FROM (SELECT * FROM public.speaking_sessions ORDER BY created_at DESC LIMIT 500) s), '[]'::json),
    'speaking_coach_sessions', COALESCE((SELECT json_agg(s) FROM (SELECT * FROM public.speaking_coach_sessions ORDER BY created_at DESC LIMIT 500) s), '[]'::json),
    'ai_coach_sessions', COALESCE((SELECT json_agg(s) FROM (SELECT * FROM public.ai_coach_sessions ORDER BY created_at DESC LIMIT 500) s), '[]'::json)
  ) INTO _result;

  RETURN _result;
END;
$$;

REVOKE ALL ON FUNCTION public.get_admin_all_sessions() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_all_sessions() TO authenticated, service_role;

-- Reassert the only supported role mutation RPC permissions.
REVOKE ALL ON FUNCTION public.set_profile_role(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_profile_role(uuid, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.get_admin_audit_logs() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_audit_logs() TO authenticated, service_role;

-- Close world-readable profile enumeration left by earlier dashboard policies.
DROP POLICY IF EXISTS "Users and admins view profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Authenticated read basic profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users view own profile or admins view all" ON public.profiles;
CREATE POLICY "Users view own profile or admins view all"
ON public.profiles FOR SELECT
TO authenticated
USING (auth.uid() = id OR public.is_admin());

REVOKE SELECT ON public.profiles FROM anon;
GRANT SELECT ON public.profiles TO authenticated, service_role;

COMMIT;
