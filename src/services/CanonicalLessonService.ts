import { supabase } from '../lib/supabase';
import type { Lesson } from '../types/lesson';

export type CanonicalLessonContent = Pick<Lesson, 'title' | 'description' | 'steps'>;
export type CanonicalLessonAction = 'save' | 'submit' | 'publish' | 'rollback';

export interface CanonicalLessonVersion {
  lesson_id: string;
  version: number;
  status: 'draft' | 'review' | 'published';
  content: CanonicalLessonContent | null;
  actor_id: string;
  created_at: string;
  restored_from: number | null;
}

export interface PublishedLessonMetadata {
  lesson_id: string;
  title: string;
  description: string;
}

export function editableLessonContent(lesson: Lesson): CanonicalLessonContent {
  return { title: lesson.title, description: lesson.description, steps: lesson.steps };
}

export function withCanonicalLessonContent(
  lesson: Lesson,
  content: CanonicalLessonContent,
): Lesson {
  return {
    ...lesson,
    title: content.title,
    description: content.description,
    steps: content.steps,
  };
}

export const CanonicalLessonService = {
  async readPublished(lessonId: string): Promise<CanonicalLessonContent | null> {
    const { data, error } = await supabase
      .rpc('get_published_canonical_lesson', { p_lesson_id: lessonId })
      .abortSignal(AbortSignal.timeout(3500));
    if (error) throw new Error(error.message);
    return data as CanonicalLessonContent | null;
  },

  async listPublishedMetadata(lessonIds: string[]): Promise<PublishedLessonMetadata[]> {
    const { data, error } = await supabase
      .rpc('list_published_canonical_lesson_metadata', { p_lesson_ids: lessonIds })
      .abortSignal(AbortSignal.timeout(3500));
    if (error) throw new Error(error.message);
    return (data ?? []) as PublishedLessonMetadata[];
  },

  async listVersions(lessonId: string, before?: number): Promise<CanonicalLessonVersion[]> {
    let query = supabase.from('canonical_lesson_versions').select('*').eq('lesson_id', lessonId);
    if (before !== undefined) query = query.lt('version', before);
    const { data, error } = await query.order('version', { ascending: false }).limit(20);
    if (error) throw new Error(error.message);
    return (data ?? []) as CanonicalLessonVersion[];
  },

  async write(
    lessonId: string,
    expectedVersion: number,
    action: CanonicalLessonAction,
    content?: CanonicalLessonContent,
    restoreVersion?: number,
  ): Promise<CanonicalLessonVersion> {
    const { data, error } = await supabase
      .rpc('write_canonical_lesson_version', {
        p_lesson_id: lessonId,
        p_expected_version: expectedVersion,
        p_action: action,
        p_content: content ?? null,
        p_restore_version: restoreVersion ?? null,
      })
      .single();
    if (error?.code === '40001') {
      throw new Error(
        'Dars boshqa oynada yangilangan. Eng yangi versiyani yuklab, qayta urinib ko‘ring.',
      );
    }
    if (error || !data) throw new Error(error?.message ?? 'Versiya saqlanmadi.');
    return data as CanonicalLessonVersion;
  },
};
