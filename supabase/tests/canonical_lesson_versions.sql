\set ON_ERROR_STOP on
-- Run against a disposable database with no existing application schema.
BEGIN;
CREATE SCHEMA auth;
DO $$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon; END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated; END IF;
END $$;
GRANT USAGE ON SCHEMA public, auth TO anon, authenticated;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
CREATE FUNCTION public.is_admin() RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT auth.uid() = '00000000-0000-0000-0000-000000000001'::uuid
$$;
\ir ../migrations/20270102170000_canonical_lesson_versions.sql

DO $$
BEGIN
  IF (SELECT count(*) FROM public.canonical_lesson_catalog) <> 140 THEN
    RAISE EXCEPTION 'Incorrect canonical lesson count';
  END IF;
END;
$$;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
DO $$
DECLARE
  lesson CONSTANT text := 'ja-n3-u1-l1';
  v public.canonical_lesson_versions;
  content jsonb := '{
    "title":"Published title","description":"Updated description","steps":[
      {"id":"ja-n3-u1-l1-s1","type":"learn","title":"Grammar","estimatedMinutes":5,
       "learnData":{"title":"Grammar","explanation":"Explanation",
       "vocabulary":[{"term":"本","meaning":"Kitob"}],
       "grammarRules":[{"pattern":"〜た","meaning":"O‘tgan zamon","examples":[{"sentence":"読んだ","translation":"O‘qidim"}]}]}},
      {"id":"ja-n3-u1-l1-s2","type":"practice","title":"Practice","estimatedMinutes":5,
       "practiceData":{"instructions":"Choose","exercises":[
         {"id":"p1","prompt":"Practice 1","type":"multiple-choice","options":["a","b"],"correctAnswer":0},
         {"id":"p2","prompt":"Practice 2","type":"multiple-choice","options":["c","d"],"correctAnswer":1}
       ]}},
      {"id":"ja-n3-u1-l1-s3","type":"test","title":"Test","estimatedMinutes":5,
       "testData":{"instructions":"Choose","passingScorePercentage":75,"questions":[
         {"id":"t1","question":"Q1","options":["a","b"],"correctAnswerIndex":0,"explanation":"A"},
         {"id":"t2","question":"Q2","options":["c","d"],"correctAnswerIndex":1,"explanation":"D"},
         {"id":"t3","question":"Q3","options":["e","f"],"correctAnswerIndex":0,"explanation":"E"},
         {"id":"t4","question":"Q4","options":["g","h"],"correctAnswerIndex":1,"explanation":"H"}
       ]}}
    ]}';
BEGIN
  SELECT * INTO STRICT v FROM public.write_canonical_lesson_version(lesson, 0, 'save', content);
  IF v.status <> 'draft' OR v.version <> 1 OR public.get_published_canonical_lesson(lesson) IS NOT NULL THEN
    RAISE EXCEPTION 'Draft exposed to learner read';
  END IF;
  BEGIN
    PERFORM public.write_canonical_lesson_version(lesson, 0, 'save', content);
    RAISE EXCEPTION 'Stale write accepted';
  EXCEPTION WHEN serialization_failure THEN NULL;
  END;
  BEGIN
    PERFORM public.write_canonical_lesson_version(lesson, 1, 'publish');
    RAISE EXCEPTION 'Draft published without review';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Review is required' THEN RAISE; END IF;
  END;
  BEGIN
    PERFORM public.write_canonical_lesson_version(lesson, 1, 'save', jsonb_set(content, '{steps,0,id}', '"renamed"'));
    RAISE EXCEPTION 'Changed canonical step ID accepted';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Canonical step IDs, types and order must be preserved' THEN RAISE; END IF;
  END;
  PERFORM public.write_canonical_lesson_version(lesson, 1, 'submit');
  IF public.get_published_canonical_lesson(lesson) IS NOT NULL THEN
    RAISE EXCEPTION 'Review exposed to learner read';
  END IF;
  PERFORM public.write_canonical_lesson_version(lesson, 2, 'publish');
  IF public.get_published_canonical_lesson(lesson) IS DISTINCT FROM content THEN RAISE EXCEPTION 'Publication missing'; END IF;

  PERFORM public.write_canonical_lesson_version(lesson, 3, 'save', jsonb_set(content, '{title}', '"Unpublished title"'));
  IF public.get_published_canonical_lesson(lesson) IS DISTINCT FROM content THEN RAISE EXCEPTION 'New draft replaced published content'; END IF;
  PERFORM public.write_canonical_lesson_version(lesson, 4, 'submit');
  PERFORM public.write_canonical_lesson_version(lesson, 5, 'publish');
  PERFORM public.write_canonical_lesson_version(lesson, 6, 'rollback', NULL, 3);
  IF public.get_published_canonical_lesson(lesson) IS DISTINCT FROM content THEN RAISE EXCEPTION 'Previous version not restored'; END IF;
  PERFORM public.write_canonical_lesson_version(lesson, 7, 'rollback', NULL, 0);
  IF public.get_published_canonical_lesson(lesson) IS NOT NULL THEN RAISE EXCEPTION 'Bundled lesson not restored'; END IF;
  PERFORM public.write_canonical_lesson_version(lesson, 8, 'rollback', NULL, 7);
  IF public.get_published_canonical_lesson(lesson) IS DISTINCT FROM content THEN RAISE EXCEPTION 'Published snapshot not restored'; END IF;

  IF NOT EXISTS (SELECT FROM public.canonical_lesson_versions
    WHERE lesson_id = lesson AND version = 9 AND restored_from = 7 AND actor_id = auth.uid())
  THEN RAISE EXCEPTION 'Rollback history missing'; END IF;
END;
$$;

SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', true);
DO $$ BEGIN
  IF EXISTS (SELECT FROM public.canonical_lesson_versions) THEN RAISE EXCEPTION 'Student read private history'; END IF;
  BEGIN
    PERFORM public.write_canonical_lesson_version('ja-n3-u1-l1', 9, 'rollback', NULL, 0);
    RAISE EXCEPTION 'Student wrote a version';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;

SET LOCAL ROLE anon;
DO $$ BEGIN
  IF public.get_published_canonical_lesson('ja-n3-u1-l1')->>'title' IS DISTINCT FROM 'Published title' THEN
    RAISE EXCEPTION 'Anonymous published read failed';
  END IF;
  IF (SELECT title FROM public.list_published_canonical_lesson_metadata(ARRAY['ja-n3-u1-l1'])) IS DISTINCT FROM 'Published title' THEN
    RAISE EXCEPTION 'Anonymous catalog read failed';
  END IF;
END $$;
ROLLBACK;
