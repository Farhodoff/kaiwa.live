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

export interface BulkAdminLessonInput {
  level: AdminLessonLevel;
  book: string;
  unitTitle: string;
  lessonNumber: number;
  title: string;
  description: string;
  estimatedMinutes: number;
  steps: LessonStep[];
}

export interface BulkLessonValidationIssue {
  index: number;
  title: string;
  issues: Array<{ path: string; message: string }>;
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

  validateBulk(inputs: BulkAdminLessonInput[]): BulkLessonValidationIssue[] {
    return inputs.flatMap((input, index) => {
      const issues: Array<{ path: string; message: string }> = [];
      if (!['N5', 'N4', 'N3', 'N2', 'N1'].includes(input.level)) {
        issues.push({ path: 'level', message: 'Daraja N5–N1 oralig‘ida bo‘lishi kerak.' });
      }
      if (input.title.trim().length < 3) {
        issues.push({ path: 'title', message: 'Sarlavha kamida 3 ta belgidan iborat bo‘lsin.' });
      }
      if (!input.book.trim()) issues.push({ path: 'book', message: 'Kitob nomi kiritilmagan.' });
      if (!input.unitTitle.trim()) {
        issues.push({ path: 'unitTitle', message: 'Unit nomi kiritilmagan.' });
      }
      if (!Number.isInteger(input.lessonNumber) || input.lessonNumber < 1) {
        issues.push({ path: 'lessonNumber', message: 'Dars raqami musbat butun son bo‘lsin.' });
      }
      if (
        !Number.isFinite(input.estimatedMinutes) ||
        input.estimatedMinutes < 5 ||
        input.estimatedMinutes > 240
      ) {
        issues.push({
          path: 'estimatedMinutes',
          message: 'Davomiylik 5–240 daqiqa oralig‘ida bo‘lsin.',
        });
      }
      if (!Array.isArray(input.steps) || input.steps.length === 0) {
        issues.push({ path: 'steps', message: 'Kamida bitta dars bosqichi kerak.' });
      } else if (['N5', 'N4', 'N3', 'N2', 'N1'].includes(input.level)) {
        const now = new Date(0).toISOString();
        const record: AdminLessonRecord = {
          id: `bulk-${index}`,
          lesson_key: `bulk-${index}`,
          language: 'ja',
          level: input.level,
          book: input.book,
          unit_title: input.unitTitle,
          lesson_number: input.lessonNumber,
          title: input.title,
          description: input.description,
          estimated_minutes: input.estimatedMinutes,
          status: 'draft',
          steps: input.steps,
          created_by: 'preflight',
          updated_by: 'preflight',
          created_at: now,
          updated_at: now,
        };
        issues.push(
          ...this.validateForPublish(record, {
            title: input.title,
            description: input.description,
            book: input.book,
            unitTitle: input.unitTitle,
            estimatedMinutes: input.estimatedMinutes,
            status: 'draft',
            steps: input.steps,
          }),
        );
      }
      return issues.length > 0
        ? [{ index, title: input.title || `Dars ${index + 1}`, issues }]
        : [];
    });
  },

  async bulkCreate(inputs: BulkAdminLessonInput[]): Promise<AdminLessonRecord[]> {
    if (inputs.length === 0) throw new Error('Import uchun dars topilmadi.');
    if (inputs.length > 100)
      throw new Error('Bir importda ko‘pi bilan 100 ta dars yuklash mumkin.');
    const validation = this.validateBulk(inputs);
    if (validation.length > 0) {
      const first = validation[0];
      throw new Error(
        `Import tekshiruvdan o‘tmadi: ${first.title} — ${first.issues[0].path}: ${first.issues[0].message}`,
      );
    }

    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) throw new Error('Admin sessiyasi topilmadi. Qayta kiring.');

    const now = new Date().toISOString();
    const payloads = inputs.map((input) => ({
      lesson_key: makeLessonKey(),
      language: 'ja' as const,
      level: input.level,
      book: input.book.trim(),
      unit_title: input.unitTitle.trim(),
      lesson_number: input.lessonNumber,
      title: input.title.trim(),
      description: input.description.trim(),
      estimated_minutes: input.estimatedMinutes,
      status: 'draft' as const,
      steps: input.steps,
      created_by: authData.user.id,
      updated_by: authData.user.id,
      updated_at: now,
    }));

    // Bitta multi-row INSERT: PostgreSQL xato topsa butun statement rollback bo‘ladi.
    const { data, error } = await supabase.from('custom_lessons').insert(payloads).select('*');
    if (error)
      throw new Error(`Bulk import bajarilmadi, hech bir dars saqlanmadi: ${error.message}`);
    if (!data || data.length !== payloads.length) {
      throw new Error('Bulk import natijasi to‘liq qaytmadi. Darslar ro‘yxatini yangilang.');
    }
    return data as AdminLessonRecord[];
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
