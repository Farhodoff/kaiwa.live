import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LessonPlayerPage } from '../LessonPlayerPage';
import { LessonService } from '../../services/LessonService';
import type { Lesson } from '../../types/lesson';

const effects = vi.hoisted(() => ({
  xp: vi.fn(),
  signals: vi.fn(),
  log: vi.fn(),
}));

vi.mock('../../context/StudyPlannerContext', () => ({
  useStudyData: () => ({
    user: { id: 'guest' },
    awardXP: effects.xp,
    settings: { showFurigana: true },
    updateSettings: vi.fn(),
  }),
}));

vi.mock('../../services/LearningSignalService', () => ({
  LearningSignalService: { processLessonCompletion: effects.signals },
}));

vi.mock('../../services/ActivityLoggingService', () => ({
  ActivityLoggingService: { logActivity: effects.log },
}));

vi.mock('../../hooks/useSEO', () => ({ useSEO: vi.fn() }));

// Mock step views with controllable pass/fail actions
vi.mock('../../components/lesson/LearnStepView', () => ({
  LearnStepView: () => (
    <div data-testid="step-learn-view">
      <h3>1-qadam: Lug‘at va Qoidalar (Kanji & Lug‘at)</h3>
    </div>
  ),
}));

vi.mock('../../components/lesson/PracticeStepView', () => ({
  PracticeStepView: ({ onCompletePractice, onNextStep }: any) => (
    <div data-testid="step-practice-view">
      <h3>2-qadam: Mustahkamlash Mashqlari</h3>
      <button onClick={() => onCompletePractice({ score: 1, total: 5 })}>
        Mashqda xato qilish (20%)
      </button>
      <button onClick={() => onCompletePractice({ score: 4, total: 5 })}>
        Mashqdan muvaffaqiyatli o‘tish (80%)
      </button>
      <button onClick={onNextStep}>Keyingi qadam (Practice)</button>
    </div>
  ),
}));

vi.mock('../../components/lesson/TestStepView', () => ({
  TestStepView: ({ instructions, questions, onCompleteTest }: any) => (
    <div data-testid="step-test-view">
      <h3>
        Test: {instructions} ({questions.length} ta savol)
      </h3>
      <button
        onClick={() =>
          onCompleteTest({
            score: 1,
            total: questions.length,
            percentage: 25,
            missedQuestions: [
              { questionId: 'q0', prompt: 'P', userAnswer: 'X', expectedAnswer: 'Y' },
            ],
          })
        }
      >
        Testdan yiqilish
      </button>
      <button
        onClick={() =>
          onCompleteTest({
            score: questions.length,
            total: questions.length,
            percentage: 100,
            missedQuestions: [],
          })
        }
      >
        Testdan a’lo o‘tish
      </button>
    </div>
  ),
}));

const mockStrictLesson: Lesson = {
  id: 'strict-flow-lesson-1',
  courseId: 'japanese-core',
  unitId: 'unit-1',
  unitTitle: '1-bo‘lim',
  language: 'ja',
  level: 'N4',
  lessonNumber: 26,
  title: '26-Dars: 〜んです / 〜んですが',
  description: 'Izoh, sabab va iltimos bildirish',
  estimatedDurationMinutes: 20,
  steps: [
    {
      id: 'step-learn',
      type: 'learn',
      title: 'Lug‘at va Qoidalar',
      estimatedMinutes: 5,
      learnData: {
        title: '26-Dars Lug‘ati va Grammatikasi',
        explanation: 'Grammatik qoidalar izohi',
      },
    },
    {
      id: 'step-practice',
      type: 'practice',
      title: 'Mustahkamlash Mashqlari',
      estimatedMinutes: 5,
      practiceData: {
        instructions: 'Mashq qiling',
        exercises: Array.from({ length: 5 }, (_, i) => ({
          id: `ex-${i}`,
          type: 'multiple-choice',
          prompt: `Mashq ${i + 1}`,
          options: ['A', 'B', 'C'],
          correctAnswer: 0,
        })),
      },
    },
    {
      id: 'step-quiz',
      type: 'test',
      title: 'JLPT N4 Sinov Testi',
      estimatedMinutes: 5,
      testData: {
        instructions: 'Grammatika testi',
        passingScorePercentage: 75,
        questions: Array.from({ length: 4 }, (_, i) => ({
          id: `q-${i}`,
          question: `Savol ${i + 1}`,
          options: ['1', '2', '3', '4'],
          correctAnswerIndex: 0,
          explanation: '',
        })),
      },
    },
    {
      id: 'step-mondai',
      type: 'test',
      title: 'Mondai Tinglash Testi (CD Audio)',
      estimatedMinutes: 5,
      testData: {
        instructions: 'Tinglash testi',
        passingScorePercentage: 75,
        questions: Array.from({ length: 2 }, (_, i) => ({
          id: `mq-${i}`,
          question: `Tinglash savoli ${i + 1}`,
          options: ['1', '2', '3', '4'],
          correctAnswerIndex: 0,
          explanation: '',
        })),
      },
    },
  ],
};

const renderLesson = (queryParam = '') =>
  render(
    <MemoryRouter initialEntries={[`/lesson/strict-flow-lesson-1${queryParam}`]}>
      <Routes>
        <Route path="/lesson/:lessonId" element={<LessonPlayerPage />} />
      </Routes>
    </MemoryRouter>,
  );

describe('Dars jarayonining qat’iy tekshiruvi (Strict Lesson Flow Verification)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    vi.clearAllMocks();
    vi.spyOn(LessonService, 'getLessonById').mockReturnValue(mockStrictLesson);
    effects.xp.mockResolvedValue(undefined);
    effects.signals.mockResolvedValue({ newCardsCount: 3, mistakesCount: 0 });
    effects.log.mockResolvedValue(undefined);
  });

  it('1. Darsni erkin tanlash saqlanadi: istalgan yapon tili darsi to‘g‘ridan-to‘g‘ri ochiladi', async () => {
    renderLesson();
    expect(await screen.findByText('26-Dars: 〜んです / 〜んですが')).toBeInTheDocument();
    expect(screen.getByTestId('step-learn-view')).toBeInTheDocument();
  });

  it('2. Dars ichidagi bosqichlarni skip qilish qat’iyan bloklanadi (URL, button va dropdown orqali)', async () => {
    // A) URL orqali oxirgi bosqichga (step 3 - mondai) to‘g‘ridan-to‘g‘ri sakrashga urinish
    renderLesson('?step=3');

    // Tizim bloklaydi va 0-bosqich (Lug‘at va Qoidalar)da ushlab turadi
    expect(await screen.findByTestId('step-learn-view')).toBeInTheDocument();
    expect(screen.queryByTestId('step-test-view')).not.toBeInTheDocument();

    // Qadamlar ro‘yxatida (select) keyingi qadamlar disabled bo‘ladi
    const select = screen.getByRole('combobox', { name: 'Qadamga sakrash' });
    expect(select).toHaveValue('0');

    // 1-bosqichdan 2-bosqich (Practice)ga o‘tish
    const nextBtn = screen.getByRole('button', { name: "Keyingi Qadamga O'tish" });
    fireEvent.click(nextBtn);

    // Endi 2-bosqich (Mashqlar) ochiladi
    expect(await screen.findByTestId('step-practice-view')).toBeInTheDocument();

    // B) Mashqni yiqilish (20% - 1/5)
    fireEvent.click(screen.getByRole('button', { name: 'Mashqda xato qilish (20%)' }));

    // Mashqdan o‘tolmaganligi sababli "Keyingi Qadamga O'tish" tugmasi NOFAOL (disabled) bo‘lib qoladi
    await waitFor(() => {
      expect(screen.getByRole('button', { name: "Keyingi Qadamga O'tish" })).toBeDisabled();
    });

    // C) Endi mashqdan muvaffaqiyatli o‘tish (80% - 4/5)
    fireEvent.click(screen.getByRole('button', { name: 'Mashqdan muvaffaqiyatli o‘tish (80%)' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: "Keyingi Qadamga O'tish" })).toBeEnabled();
    });

    // 3-bosqich (Quiz test)ga o‘tish
    fireEvent.click(screen.getByRole('button', { name: "Keyingi Qadamga O'tish" }));
    expect(await screen.findByText('Test: Grammatika testi (4 ta savol)')).toBeInTheDocument();

    // D) Testdan yiqilish
    fireEvent.click(screen.getByRole('button', { name: 'Testdan yiqilish' }));

    // Testdan o‘tmaguncha 4-bosqich (Mondai)ga o‘tish imkoni yo‘q
    await waitFor(() => {
      expect(screen.getByRole('button', { name: "Keyingi Qadamga O'tish" })).toBeDisabled();
    });
  });

  it('3. Umumiy natija barcha bosqichlardan (mashq 4/5 + test 4/4 + mondai 2/2) to‘g‘ri hisoblanadi', async () => {
    renderLesson();

    // 1-bosqich: Learn -> Next
    fireEvent.click(screen.getByRole('button', { name: "Keyingi Qadamga O'tish" }));

    // 2-bosqich: Practice (4/5 ball = 80%)
    await screen.findByTestId('step-practice-view');
    fireEvent.click(screen.getByRole('button', { name: 'Mashqdan muvaffaqiyatli o‘tish (80%)' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: "Keyingi Qadamga O'tish" })).toBeEnabled();
    });
    fireEvent.click(screen.getByRole('button', { name: "Keyingi Qadamga O'tish" }));

    // 3-bosqich: JLPT Test (4/4 ball = 100%)
    await screen.findByText('Test: Grammatika testi (4 ta savol)');
    fireEvent.click(screen.getByRole('button', { name: 'Testdan a’lo o‘tish' }));

    // 4-bosqich: Mondai Tinglash Testi (2/2 ball = 100%)
    await screen.findByText('Test: Tinglash testi (2 ta savol)');
    fireEvent.click(screen.getByRole('button', { name: 'Testdan a’lo o‘tish' }));

    // Yakuniy oyna (Completion View) chiqishi kerak
    expect(await screen.findByText('Dars yakunlandi')).toBeInTheDocument();

    // Jami to‘g‘ri javoblar: 4 (mashq) + 4 (test) + 2 (mondai) = 10 ta
    // Jami savollar soni: 5 (mashq) + 4 (test) + 2 (mondai) = 11 ta
    // Umumiy foiz: 10 / 11 = 91%
    expect(screen.getByText('10/11 (91%)')).toBeInTheDocument();

    // Har bir bosqich bo‘yicha alohida natijalar ko‘rsatilishi
    expect(screen.getByText('4/5 · 80%')).toBeInTheDocument();
    expect(screen.getByText('4/4 · 100%')).toBeInTheDocument();
    expect(screen.getByText('2/2 · 100%')).toBeInTheDocument();

    // XP va signallar to‘g‘ri chaqirilgan
    expect(effects.xp).toHaveBeenCalledWith(50);
    expect(effects.signals).toHaveBeenCalledOnce();
  });
});
