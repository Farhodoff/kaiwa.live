import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LEVEL_LOADERS } from '../../../data/curriculum/curriculumLessons';
import {
  CanonicalLessonService,
  editableLessonContent,
  type CanonicalLessonVersion,
} from '../../../services/CanonicalLessonService';
import { CanonicalLessonEditor } from '../CanonicalLessonEditor';

vi.mock('../../../services/CanonicalLessonService', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('../../../services/CanonicalLessonService')>();
  return {
    ...original,
    CanonicalLessonService: { listVersions: vi.fn(), write: vi.fn() },
  };
});
vi.mock('../../lesson/LearnStepView', () => ({ LearnStepView: () => null }));
vi.mock('../../lesson/PracticeStepView', () => ({ PracticeStepView: () => null }));
vi.mock('../../lesson/TestStepView', () => ({ TestStepView: () => null }));

describe('CanonicalLessonEditor', () => {
  afterEach(() => vi.restoreAllMocks());

  it('saves a draft, sends the exact saved version for review, publishes and restores the original', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const [original] = await LEVEL_LOADERS.N3();
    const edited = { ...editableLessonContent(original), title: 'Tahrirlangan dars' };
    const revision = (
      version: number,
      status: CanonicalLessonVersion['status'],
      rollback = false,
    ): CanonicalLessonVersion => ({
      lesson_id: original.id,
      version,
      status,
      content: rollback ? null : edited,
      actor_id: 'editor',
      created_at: '2027-01-02T10:00:00Z',
      restored_from: rollback ? 0 : null,
    });

    vi.mocked(CanonicalLessonService.listVersions).mockResolvedValue([]);
    const write = vi.mocked(CanonicalLessonService.write);
    write
      .mockResolvedValueOnce(revision(1, 'draft'))
      .mockResolvedValueOnce(revision(2, 'review'))
      .mockResolvedValueOnce(revision(3, 'published'))
      .mockResolvedValueOnce(revision(4, 'published', true));
    render(<CanonicalLessonEditor lesson={original} onClose={vi.fn()} />);

    fireEvent.change(await screen.findByLabelText('Dars nomi'), {
      target: { value: edited.title },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Qoralamani saqlash' }));
    expect(write).toHaveBeenNthCalledWith(1, original.id, 0, 'save', edited, undefined);

    fireEvent.click(await screen.findByRole('button', { name: 'Reviewga yuborish' }));
    expect(write).toHaveBeenNthCalledWith(2, original.id, 1, 'submit', undefined, undefined);

    fireEvent.click(await screen.findByRole('button', { name: 'Nashr qilish' }));
    expect(write).toHaveBeenNthCalledWith(3, original.id, 2, 'publish', undefined, undefined);

    fireEvent.click(await screen.findByText('Versiya tarixi'));
    fireEvent.change(screen.getByLabelText('Qaytariladigan versiya'), { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Versiyani qaytarish' }));
    expect(write).toHaveBeenNthCalledWith(4, original.id, 3, 'rollback', undefined, 0);
    await waitFor(() => expect(screen.getByLabelText('Dars nomi')).toHaveValue(original.title));
  });
});
