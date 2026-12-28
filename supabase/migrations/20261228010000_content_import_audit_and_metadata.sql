-- Content audit trail and common ownership metadata for admin imports.
-- This migration is intentionally additive so existing content is preserved.

CREATE TABLE IF NOT EXISTS public.content_import_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content_type TEXT NOT NULL CHECK (content_type IN ('kanji','grammar','quiz','reading','listening','flashcards','lesson')),
  file_name TEXT,
  source_type TEXT NOT NULL DEFAULT 'manual' CHECK (source_type IN ('manual','csv','json','zip')),
  total_count INTEGER NOT NULL DEFAULT 0 CHECK (total_count >= 0),
  added_count INTEGER NOT NULL DEFAULT 0 CHECK (added_count >= 0),
  updated_count INTEGER NOT NULL DEFAULT 0 CHECK (updated_count >= 0),
  failed_count INTEGER NOT NULL DEFAULT 0 CHECK (failed_count >= 0),
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('processing','completed','failed')),
  error_details JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS content_import_batches_created_at_idx
  ON public.content_import_batches(created_at DESC);
CREATE INDEX IF NOT EXISTS content_import_batches_content_type_idx
  ON public.content_import_batches(content_type);

ALTER TABLE public.content_import_batches ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins can read content import history" ON public.content_import_batches;
CREATE POLICY "Admins can read content import history"
  ON public.content_import_batches FOR SELECT TO authenticated
  USING ((SELECT public.is_admin()));
DROP POLICY IF EXISTS "Admins can create content import history" ON public.content_import_batches;
CREATE POLICY "Admins can create content import history"
  ON public.content_import_batches FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_admin()) AND created_by = (SELECT auth.uid()));
GRANT SELECT, INSERT ON public.content_import_batches TO authenticated;

DO $$
DECLARE table_name TEXT;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'custom_kanji', 'custom_grammar', 'custom_quiz_questions',
    'custom_reading_passages', 'custom_listening_questions', 'custom_lessons'
  ] LOOP
    IF to_regclass('public.' || table_name) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id)', table_name);
      EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES auth.users(id)', table_name);
      EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ', table_name);
    END IF;
  END LOOP;
END $$;
