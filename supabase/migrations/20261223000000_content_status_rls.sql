-- Keep draft/review custom content private while allowing published content to be public.

ALTER TABLE public.custom_kanji ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_grammar ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "custom_kanji_select_policy" ON public.custom_kanji;
DROP POLICY IF EXISTS "custom_kanji_public_published_select" ON public.custom_kanji;
DROP POLICY IF EXISTS "custom_kanji_admin_all_select" ON public.custom_kanji;
CREATE POLICY "custom_kanji_public_published_select"
  ON public.custom_kanji FOR SELECT
  TO anon, authenticated
  USING (status = 'published');

CREATE POLICY "custom_kanji_admin_all_select"
  ON public.custom_kanji FOR SELECT
  TO authenticated
  USING ((SELECT public.is_admin()));

DROP POLICY IF EXISTS "custom_kanji_insert_policy" ON public.custom_kanji;
CREATE POLICY "custom_kanji_admin_insert"
  ON public.custom_kanji FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT public.is_admin()));

DROP POLICY IF EXISTS "custom_kanji_update_policy" ON public.custom_kanji;
CREATE POLICY "custom_kanji_admin_update"
  ON public.custom_kanji FOR UPDATE
  TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

DROP POLICY IF EXISTS "custom_kanji_delete_policy" ON public.custom_kanji;
CREATE POLICY "custom_kanji_admin_delete"
  ON public.custom_kanji FOR DELETE
  TO authenticated
  USING ((SELECT public.is_admin()));

DROP POLICY IF EXISTS "custom_grammar_select_policy" ON public.custom_grammar;
DROP POLICY IF EXISTS "custom_grammar_public_published_select" ON public.custom_grammar;
DROP POLICY IF EXISTS "custom_grammar_admin_all_select" ON public.custom_grammar;
CREATE POLICY "custom_grammar_public_published_select"
  ON public.custom_grammar FOR SELECT
  TO anon, authenticated
  USING (status = 'published');

CREATE POLICY "custom_grammar_admin_all_select"
  ON public.custom_grammar FOR SELECT
  TO authenticated
  USING ((SELECT public.is_admin()));

DROP POLICY IF EXISTS "custom_grammar_insert_policy" ON public.custom_grammar;
CREATE POLICY "custom_grammar_admin_insert"
  ON public.custom_grammar FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT public.is_admin()));

DROP POLICY IF EXISTS "custom_grammar_update_policy" ON public.custom_grammar;
CREATE POLICY "custom_grammar_admin_update"
  ON public.custom_grammar FOR UPDATE
  TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK ((SELECT public.is_admin()));

DROP POLICY IF EXISTS "custom_grammar_delete_policy" ON public.custom_grammar;
CREATE POLICY "custom_grammar_admin_delete"
  ON public.custom_grammar FOR DELETE
  TO authenticated
  USING ((SELECT public.is_admin()));

