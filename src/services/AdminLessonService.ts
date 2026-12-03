import { supabase } from '../lib/supabase';
import type { Lesson, LessonStep } from '../types/lesson';
import { validateCurriculumLesson } from '../data/curriculum/validateCurriculumStructure';

export type AdminLessonStatus = 'draft' | 'review' | 'published';
export type AdminLessonLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';

export interface AdminLessonRecord {
  id: string;
  lesson_key: string;
  language: 'ja';
  level: AdminLessonLevel;
  book: string;
  unit_title: string;
  lesson_number: number;
  title: string;
  description: string;
  estimated_minutes: number;
  status: AdminLessonStatus;
  steps: LessonStep[];
  created_by: string;
  updated_by: string;
  created_at: string;
  updated_at: string;
}

export interface CreateAdminLessonInput {
  level: AdminLessonLevel;
  book: string;
  unitTitle: string;
  lessonNumber: number;
  title: string;
  description: string;
  estimatedMinutes: number;
  status: Exclude<AdminLessonStatus, 'published'>;
}

export interface UpdateAdminLessonInput {
  title: string;
  description: string;
  book: string;
  unitTitle: string;
  estimatedMinutes: number;
  status: AdminLessonStatus;
  steps: LessonStep[];
}

export interface DuplicateAdminLessonInput {
  lessonNumber: number;
}

const makeLessonKey = (): string => {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `ja-custom-${randomPart}`;
};

export const AdminLessonService = {
  toLesson(record: AdminLessonRecord): Lesson {
    return {
      id: record.lesson_key,
      courseId: `ja-${record.level.toLowerCase()}-custom`,
      unitId: `custom-${record.level.toLowerCase()}`,
      unitTitle: record.unit_title,
      language: 'ja',
      level: record.level,
      lessonNumber: record.lesson_number,
      title: record.title,
      description: record.description,
      estimatedDurationMinutes: record.estimated_minutes,
      icon: '📘',
      steps: record.steps,
    };
  },

  async list(): Promise<AdminLessonRecord[]> {
    const { data, error } = await supabase
      .from('custom_lessons')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(`Darslar serverdan yuklanmadi: ${error.message}`);
    }

    return (data || []) as AdminLessonRecord[];
  },

  async create(input: CreateAdminLessonInput): Promise<AdminLessonRecord> {
    const title = input.title.trim();
    const book = input.book.trim();
    const unitTitle = input.unitTitle.trim();

    if (title.length < 3) throw new Error('Dars sarlavhasi kamida 3 ta belgidan iborat bo‘lsin.');
    if (!book) throw new Error('Kitob yoki kurs nomi kiritilishi shart.');
    if (!unitTitle) throw new Error('Unit yoki bob nomi kiritilishi shart.');
    if (!Number.isInteger(input.lessonNumber) || input.lessonNumber < 1) {
      throw new Error('Dars raqami noto‘g‘ri.');
    }

    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      throw new Error('Admin sessiyasi topilmadi. Qayta kiring.');
    }

    const now = new Date().toISOString();
    const payload = {
      lesson_key: makeLessonKey(),
      language: 'ja' as const,
      level: input.level,
      book,
      unit_title: unitTitle,
      lesson_number: input.lessonNumber,
      title,
      description: input.description.trim(),
      estimated_minutes: input.estimatedMinutes,
      status: input.status,
      steps: [],
      created_by: authData.user.id,
      updated_by: authData.user.id,
      updated_at: now,
    };

    const { data, error } = await supabase
      .from('custom_lessons')
      .insert(payload)
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(`Dars serverga saqlanmadi: ${error?.message || 'noma’lum xatolik'}`);
    }

    return data as AdminLessonRecord;
  },

  async listPublished(level?: AdminLessonLevel): Promise<Lesson[]> {
    let query = supabase
      .from('custom_lessons')
      .select('*')
      .eq('status', 'published')
      .order('lesson_number', { ascending: true });
    if (level) query = query.eq('level', level);

    const { data, error } = await query;
    if (error) throw new Error(`Nashr qilingan darslar yuklanmadi: ${error.message}`);
    return ((data || []) as AdminLessonRecord[]).map((record) => this.toLesson(record));
  },

  async getPublishedByKey(lessonKey: string): Promise<Lesson | null> {
    const { data, error } = await supabase
      .from('custom_lessons')
      .select('*')
      .eq('lesson_key', lessonKey)
      .eq('status', 'published')
      .maybeSingle();

    if (error) throw new Error(`Dars yuklanmadi: ${error.message}`);
    return data ? this.toLesson(data as AdminLessonRecord) : null;
  },

  validateForPublish(record: AdminLessonRecord, input: UpdateAdminLessonInput) {
    const lesson = this.toLesson({
      ...record,
      title: input.title.trim(),
      description: input.description.trim(),
      book: input.book.trim(),
      unit_title: input.unitTitle.trim(),
      estimated_minutes: input.estimatedMinutes,
      status: input.status,
      steps: input.steps,
    });
    const profile = ['N5', 'N4'].includes(record.level) ? 'N5_N4' : 'N3_N2_N1';
    return validateCurriculumLesson(lesson, profile);
  },

  async update(
    record: AdminLessonRecord,
    input: UpdateAdminLessonInput,
  ): Promise<AdminLessonRecord> {
    if (!Array.isArray(input.steps)) throw new Error('Dars bosqichlari massiv bo‘lishi kerak.');
    if (input.title.trim().length < 3) throw new Error('Dars sarlavhasi juda qisqa.');
    if (!input.book.trim() || !input.unitTitle.trim()) {
      throw new Error('Kitob va unit nomi kiritilishi shart.');
    }

    const validation = this.validateForPublish(record, input);
    if (input.status === 'published' && validation.length > 0) {
      throw new Error(
        `Dars publish talablariga javob bermadi: ${validation[0].path} — ${validation[0].message}`,
      );
    }

    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) throw new Error('Admin sessiyasi topilmadi. Qayta kiring.');

    const { data, error } = await supabase
      .from('custom_lessons')
      .update({
        title: input.title.trim(),
        description: input.description.trim(),
        book: input.book.trim(),
        unit_title: input.unitTitle.trim(),
        estimated_minutes: input.estimatedMinutes,
        status: input.status,
        steps: input.steps,
        updated_by: authData.user.id,
        updated_at: new Date().toISOString(),
      })
      .eq('id', record.id)
      .eq('updated_at', record.updated_at)
      .select('*')
      .single();

    if (error || !data) {
      if (error?.code === 'PGRST116') {
        throw new Error(
          'Bu dars boshqa oynada yangilangan. Sahifani qayta yuklab, o‘zgarishlarni qayta kiriting.',
        );
      }
      throw new Error(`Dars yangilanmadi: ${error?.message || 'noma’lum xatolik'}`);
    }
    return data as AdminLessonRecord;
  },

  async duplicate(
    record: AdminLessonRecord,
    input: DuplicateAdminLessonInput,
  ): Promise<AdminLessonRecord> {
    if (!Number.isInteger(input.lessonNumber) || input.lessonNumber < 1) {
      throw new Error('Yangi dars raqami noto‘g‘ri.');
    }

    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) throw new Error('Admin sessiyasi topilmadi. Qayta kiring.');

    const now = new Date().toISOString();
    const { data, error } = await supabase
      .from('custom_lessons')
      .insert({
        lesson_key: makeLessonKey(),
        language: 'ja' as const,
        level: record.level,
        book: record.book,
        unit_title: record.unit_title,
        lesson_number: input.lessonNumber,
        title: `${record.title} — nusxa`,
        description: record.description,
        estimated_minutes: record.estimated_minutes,
        status: 'draft' as const,
        steps: record.steps,
        created_by: authData.user.id,
        updated_by: authData.user.id,
        updated_at: now,
      })
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(`Dars nusxalanmadi: ${error?.message || 'noma’lum xatolik'}`);
    }
    return data as AdminLessonRecord;
  },

  async delete(recordId: string): Promise<void> {
    const { error } = await supabase.from('custom_lessons').delete().eq('id', recordId);
    if (error) throw new Error(`Dars o‘chirilmadi: ${error.message}`);
  },
};
