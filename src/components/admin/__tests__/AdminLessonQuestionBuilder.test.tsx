import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { LessonStep } from '../../../types/lesson';
import { AdminLessonQuestionBuilder } from '../AdminLessonQuestionBuilder';

const steps: LessonStep[] = [
  {
    id: 'test-step',
    title: 'Yakuniy test',
    type: 'test',
    estimatedMinutes: 10,
    testData: {
      instructions: 'Savollarga javob bering.',
      passingScorePercentage: 75,
      questions: [
        {
          id: 'question-1',
          question: 'Birinchi savol',
          options: ['A1', 'B1', 'C1', 'D1'],
          correctAnswerIndex: 0,
          explanation: 'Izoh',
          category: 'grammar',
        },
      ],
    },
  },
];

describe('AdminLessonQuestionBuilder', () => {
  it('updates a test question without editing raw JSON', () => {
    const onChange = vi.fn();
    render(<AdminLessonQuestionBuilder steps={steps} onChange={onChange} />);

    fireEvent.change(screen.getByDisplayValue('Birinchi savol'), {
      target: { value: 'Yangilangan savol' },
    });

    expect(onChange).toHaveBeenCalledWith([
      expect.objectContaining({
        testData: expect.objectContaining({
          questions: [expect.objectContaining({ question: 'Yangilangan savol' })],
        }),
      }),
    ]);
  });

  it('adds a new test question with answer options and explanation', () => {
    const onChange = vi.fn();
    render(<AdminLessonQuestionBuilder steps={steps} onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: /Yangi test savoli/i }));

    const nextSteps = onChange.mock.calls[0][0] as LessonStep[];
    expect(nextSteps[0].testData?.questions).toHaveLength(2);
    expect(nextSteps[0].testData?.questions[1]).toEqual(
      expect.objectContaining({
        question: 'Yangi savol',
        options: ['A', 'B', 'C', 'D'],
        correctAnswerIndex: 0,
      }),
    );
  });
});
