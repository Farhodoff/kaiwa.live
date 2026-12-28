CREATE TABLE IF NOT EXISTS public.custom_quiz_questions (
  id TEXT PRIMARY KEY,
  level TEXT NOT NULL CHECK (level IN ('N5','N4','N3','N2','N1')),
  pattern TEXT NOT NULL DEFAULT '',
  question_text TEXT NOT NULL,
  options JSONB NOT NULL DEFAULT '[]'::jsonb,
  correct_answer INTEGER NOT NULL DEFAULT 0,
  explanation_uzbek TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft','review','published')),
  created_by UUID REFERENCES auth.users(id),
  updated_by UUID REFERENCES auth.users(id),
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.custom_reading_passages (
  id TEXT PRIMARY KEY,
  level TEXT NOT NULL CHECK (level IN ('N5','N4','N3','N2','N1')),
  title TEXT NOT NULL,
  passage_type TEXT NOT NULL DEFAULT 'short',
  japanese_content TEXT NOT NULL DEFAULT '',
  uzbek_translation TEXT NOT NULL DEFAULT '',
  recommended_time_minutes INTEGER NOT NULL DEFAULT 5 CHECK (recommended_time_minutes > 0),
  questions JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft','review','published')),
  created_by UUID REFERENCES auth.users(id),
  updated_by UUID REFERENCES auth.users(id),
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.custom_quiz_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_reading_passages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "custom_quiz_public_published_select" ON public.custom_quiz_questions
  FOR SELECT TO anon, authenticated USING (status = 'published');
CREATE POLICY "custom_quiz_admin_all_select" ON public.custom_quiz_questions
  FOR SELECT TO authenticated USING ((SELECT public.is_admin()));
CREATE POLICY "custom_quiz_admin_insert" ON public.custom_quiz_questions
  FOR INSERT TO authenticated WITH CHECK ((SELECT public.is_admin()));
CREATE POLICY "custom_quiz_admin_update" ON public.custom_quiz_questions
  FOR UPDATE TO authenticated USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()));
CREATE POLICY "custom_quiz_admin_delete" ON public.custom_quiz_questions
  FOR DELETE TO authenticated USING ((SELECT public.is_admin()));

CREATE POLICY "custom_reading_public_published_select" ON public.custom_reading_passages
  FOR SELECT TO anon, authenticated USING (status = 'published');
CREATE POLICY "custom_reading_admin_all_select" ON public.custom_reading_passages
  FOR SELECT TO authenticated USING ((SELECT public.is_admin()));
CREATE POLICY "custom_reading_admin_insert" ON public.custom_reading_passages
  FOR INSERT TO authenticated WITH CHECK ((SELECT public.is_admin()));
CREATE POLICY "custom_reading_admin_update" ON public.custom_reading_passages
  FOR UPDATE TO authenticated USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()));
CREATE POLICY "custom_reading_admin_delete" ON public.custom_reading_passages
  FOR DELETE TO authenticated USING ((SELECT public.is_admin()));

GRANT SELECT ON public.custom_quiz_questions, public.custom_reading_passages TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.custom_quiz_questions, public.custom_reading_passages TO authenticated;
