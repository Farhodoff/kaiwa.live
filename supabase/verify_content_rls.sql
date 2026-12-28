-- Read-only verification for the custom content tables.

SELECT table_name, column_name, data_type, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('custom_kanji', 'custom_grammar')
  AND column_name IN ('status', 'created_by', 'updated_by', 'published_at')
ORDER BY table_name, column_name;

SELECT schemaname, tablename, policyname, roles, cmd
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('custom_kanji', 'custom_grammar')
ORDER BY tablename, policyname;

SELECT
  (SELECT COUNT(*) FROM public.custom_kanji) AS kanji_total,
  (SELECT COUNT(*) FROM public.custom_kanji WHERE status = 'published') AS kanji_published,
  (SELECT COUNT(*) FROM public.custom_grammar) AS grammar_total,
  (SELECT COUNT(*) FROM public.custom_grammar WHERE status = 'published') AS grammar_published;
