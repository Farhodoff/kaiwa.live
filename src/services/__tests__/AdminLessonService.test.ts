import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  from: vi.fn(),
}));

vi.mock('../../lib/supabase', () => ({
  supabase: {
    auth: { getUser: mocks.getUser },
    from: mocks.from,
  },
}));

import { AdminLessonService } from '../AdminLessonService';

const input = {
  level: 'N5' as const,
  book: 'Minna no Nihongo 1',
  unitTitle: 'Unit 6',
  lessonNumber: 26,
  title: 'Oila a’zolari va kasblar',
  description: 'Oila haqida gapirish.',
  estimatedMinutes: 25,
  status: 'draft' as const,
};

const record = {
  id: '22222222-2222-4222-8222-222222222222',
  lesson_key: 'ja-custom-test',
  language: 'ja' as const,
  level: 'N5' as const,
  book: input.book,
  unit_title: input.unitTitle,
  lesson_number: input.lessonNumber,
  title: input.title,
  description: input.description,
  estimated_minutes: 25,
  status: 'draft' as const,
  steps: [],
  created_by: '11111111-1111-4111-8111-111111111111',
  updated_by: '11111111-1111-4111-8111-111111111111',
  created_at: '2026-12-03T00:00:00.000Z',
  updated_at: '2026-12-03T00:00:00.000Z',
};

describe('AdminLessonService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUser.mockResolvedValue({
      data: { user: { id: '11111111-1111-4111-8111-111111111111' } },
      error: null,
    });
  });

  it('creates a real server lesson and returns the inserted row', async () => {
    const single = vi.fn().mockResolvedValue({ data: record, error: null });
    const select = vi.fn().mockReturnValue({ single });
    const insert = vi.fn().mockReturnValue({ select });
    mocks.from.mockReturnValue({ insert });

    await expect(AdminLessonService.create(input)).resolves.toEqual(record);
    expect(mocks.from).toHaveBeenCalledWith('custom_lessons');
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({
        title: input.title,
        lesson_number: 26,
        status: 'draft',
        steps: [],
      }),
    );
  });

  it('does not report success when Supabase rejects the insert', async () => {
    const single = vi.fn().mockResolvedValue({
      data: null,
      error: { message: 'new row violates row-level security policy' },
    });
    mocks.from.mockReturnValue({
      insert: vi.fn().mockReturnValue({ select: vi.fn().mockReturnValue({ single }) }),
    });

    await expect(AdminLessonService.create(input)).rejects.toThrow('Dars serverga saqlanmadi');
  });

  it('requires a valid authenticated admin session before insert', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: { message: 'expired' } });

    await expect(AdminLessonService.create(input)).rejects.toThrow('Admin sessiyasi topilmadi');
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it('maps only published rows into learner lessons', async () => {
    const order = vi.fn().mockReturnValue({
      eq: vi.fn().mockResolvedValue({ data: [{ ...record, status: 'published' }], error: null }),
    });
    const eq = vi.fn().mockReturnValue({ order });
    mocks.from.mockReturnValue({ select: vi.fn().mockReturnValue({ eq }) });

    const lessons = await AdminLessonService.listPublished('N5');

    expect(lessons).toHaveLength(1);
    expect(lessons[0]).toEqual(
      expect.objectContaining({ id: 'ja-custom-test', level: 'N5', title: input.title }),
    );
    expect(eq).toHaveBeenCalledWith('status', 'published');
  });

  it('blocks publishing incomplete content before any database update', async () => {
    await expect(
      AdminLessonService.update(record, {
        title: record.title,
        description: record.description,
        book: record.book,
        unitTitle: record.unit_title,
        estimatedMinutes: 25,
        status: 'published',
        steps: [],
      }),
    ).rejects.toThrow('publish talablariga javob bermadi');

    expect(mocks.getUser).not.toHaveBeenCalled();
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it('prevents stale admin edits from overwriting a newer lesson version', async () => {
    const single = vi.fn().mockResolvedValue({
      data: null,
      error: { code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned' },
    });
    const select = vi.fn().mockReturnValue({ single });
    const secondEq = vi.fn().mockReturnValue({ select });
    const firstEq = vi.fn().mockReturnValue({ eq: secondEq });
    const update = vi.fn().mockReturnValue({ eq: firstEq });
    mocks.from.mockReturnValue({ update });

    await expect(
      AdminLessonService.update(record, {
        title: record.title,
        description: record.description,
        book: record.book,
        unitTitle: record.unit_title,
        estimatedMinutes: record.estimated_minutes,
        status: 'draft',
        steps: [],
      }),
    ).rejects.toThrow('boshqa oynada yangilangan');

    expect(firstEq).toHaveBeenCalledWith('id', record.id);
    expect(secondEq).toHaveBeenCalledWith('updated_at', record.updated_at);
  });

  it('duplicates a lesson as a new draft with its content preserved', async () => {
    const duplicated = {
      ...record,
      id: '33333333-3333-4333-8333-333333333333',
      lesson_key: 'ja-custom-copy',
      lesson_number: 27,
      title: `${record.title} — nusxa`,
    };
    const single = vi.fn().mockResolvedValue({ data: duplicated, error: null });
    const select = vi.fn().mockReturnValue({ single });
    const insert = vi.fn().mockReturnValue({ select });
    mocks.from.mockReturnValue({ insert });

    await expect(AdminLessonService.duplicate(record, { lessonNumber: 27 })).resolves.toEqual(
      duplicated,
    );
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({
        lesson_number: 27,
        status: 'draft',
        steps: record.steps,
      }),
    );
  });
});
