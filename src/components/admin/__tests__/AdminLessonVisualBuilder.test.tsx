import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ALL_JAPANESE_LESSONS } from '../../../data/curriculum/curriculumLessons';
import { AdminLessonVisualBuilder } from '../AdminLessonVisualBuilder';

describe('AdminLessonVisualBuilder', () => {
  it('adds vocabulary without requiring JSON editing', () => {
    const lesson = ALL_JAPANESE_LESSONS.find((item) => item.level === 'N5')!;
    const onChange = vi.fn();
    render(<AdminLessonVisualBuilder steps={lesson.steps} onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: /Lug‘at qo‘shish/i }));

    expect(onChange).toHaveBeenCalledTimes(1);
    const nextSteps = onChange.mock.calls[0][0];
    expect(nextSteps[0].learnData.vocabulary).toHaveLength(
      lesson.steps[0].learnData!.vocabulary!.length + 1,
    );
  });

  it('supports fill-blank and sentence-order exercise creation', () => {
    const lesson = ALL_JAPANESE_LESSONS.find((item) => item.level === 'N5')!;
    const onChange = vi.fn();
    render(<AdminLessonVisualBuilder steps={lesson.steps} onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: /fill-in-blank/i }));
    fireEvent.click(screen.getByRole('button', { name: /sentence-order/i }));

    expect(onChange).toHaveBeenCalledTimes(2);
    expect(
      onChange.mock.calls[0][0]
        .find((step: { type: string }) => step.type === 'practice')
        .practiceData.exercises.at(-1).type,
    ).toBe('fill-in-blank');
    expect(
      onChange.mock.calls[1][0]
        .find((step: { type: string }) => step.type === 'practice')
        .practiceData.exercises.at(-1).type,
    ).toBe('sentence-order');
  });
});
