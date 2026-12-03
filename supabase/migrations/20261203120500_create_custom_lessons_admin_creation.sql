CREATE TABLE IF NOT EXISTS public.custom_lessons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_key TEXT NOT NULL UNIQUE,
  language TEXT NOT NULL DEFAULT 'ja' CHECK (language IN ('ja')),
  level TEXT NOT NULL CHECK (level IN ('N5', 'N4', 'N3', 'N2', 'N1')),
  book TEXT NOT NULL,
  unit_title TEXT NOT NULL,
  lesson_number INTEGER NOT NULL CHECK (lesson_number > 0),
  title TEXT NOT NULL CHECK (char_length(btrim(title)) >= 3),
  description TEXT NOT NULL DEFAULT '',
  estimated_minutes INTEGER NOT NULL DEFAULT 25 CHECK (estimated_minutes BETWEEN 5 AND 240),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'review', 'published')),
  steps JSONB NOT NULL DEFAULT '[]'::JSONB CHECK (jsonb_typeof(steps) = 'array'),
  created_by UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  updated_by UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT custom_lessons_published_has_steps
    CHECK (status <> 'published' OR jsonb_array_length(steps) > 0)
);

CREATE INDEX IF NOT EXISTS custom_lessons_level_lesson_number_idx
  ON public.custom_lessons(level, lesson_number);
CREATE INDEX IF NOT EXISTS custom_lessons_status_idx
  ON public.custom_lessons(status);

ALTER TABLE public.custom_lessons ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Published custom lessons are readable" ON public.custom_lessons;
CREATE POLICY "Published custom lessons are readable"
  ON public.custom_lessons FOR SELECT TO anon, authenticated
  USING (status = 'published');

DROP POLICY IF EXISTS "Admins can read all custom lessons" ON public.custom_lessons;
CREATE POLICY "Admins can read all custom lessons"
  ON public.custom_lessons FOR SELECT TO authenticated
  USING ((SELECT public.is_admin()));

DROP POLICY IF EXISTS "Admins can insert custom lessons" ON public.custom_lessons;
CREATE POLICY "Admins can insert custom lessons"
  ON public.custom_lessons FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT public.is_admin())
    AND created_by = (SELECT auth.uid())
    AND updated_by = (SELECT auth.uid())
  );

DROP POLICY IF EXISTS "Admins can update custom lessons" ON public.custom_lessons;
CREATE POLICY "Admins can update custom lessons"
  ON public.custom_lessons FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin()))
  WITH CHECK (
    (SELECT public.is_admin())
    AND updated_by = (SELECT auth.uid())
  );

DROP POLICY IF EXISTS "Admins can delete custom lessons" ON public.custom_lessons;
CREATE POLICY "Admins can delete custom lessons"
  ON public.custom_lessons FOR DELETE TO authenticated
  USING ((SELECT public.is_admin()));

REVOKE ALL ON TABLE public.custom_lessons FROM anon, authenticated;
GRANT SELECT ON TABLE public.custom_lessons TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.custom_lessons TO authenticated;
