import fs from 'node:fs';
import path from 'node:path';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LessonPlayerPage } from '../LessonPlayerPage';
import { LessonService } from '../../services/LessonService';
import { PracticeStepView } from '../../components/lesson/PracticeStepView';
import { TestStepView } from '../../components/lesson/TestStepView';
import type { Lesson } from '../../types/lesson';

const mocks = vi.hoisted(() => ({
  awardXP: vi.fn(),
  processCompletion: vi.fn(),
  logActivity: vi.fn(),
  updateSettings: vi.fn(),
}));

vi.mock('../../context/StudyPlannerContext', () => ({
  useStudyData: () => ({
    user: { id: 'student-p4' },
    awardXP: mocks.awardXP,
    settings: { showFurigana: true },
    updateSettings: mocks.updateSettings,
  }),
}));

vi.mock('../../services/LearningSignalService', () => ({
  LearningSignalService: { processLessonCompletion: mocks.processCompletion },
}));

vi.mock('../../services/ActivityLoggingService', () => ({
  ActivityLoggingService: { logActivity: mocks.logActivity },
}));

vi.mock('../../hooks/useSEO', () => ({ useSEO: vi.fn() }));

vi.mock('../../components/lesson/LearnStepView', () => ({
  LearnStepView: ({ content }: { content: { title: string } }) => (
    <div data-testid="learn-view">
      <h2>{content.title}</h2>
    </div>
  ),
}));

vi.mock('../../components/lesson/PracticeStepView', () => ({
  PracticeStepView: ({ onCompletePractice, onDirtyChange }: any) => (
    <div data-testid="practice-view">
      <button type="button" onClick={() => onDirtyChange?.(true)}>
        Select answer
      </button>
      <button type="button" onClick={() => onCompletePractice({ score: 4, total: 4 })}>
        Pass practice
      </button>
    </div>
  ),
}));

vi.mock('../../components/lesson/TestStepView', () => ({
  TestStepView: ({ onCompleteTest }: any) => (
    <div data-testid="test-view">
      <button
        type="button"
        onClick={() => onCompleteTest({ score: 2, total: 2, percentage: 100, missedQuestions: [] })}
      >
        Pass test
      </button>
    </div>
  ),
}));

const sampleLesson: Lesson = {
  id: 'ja-phase4-l1',
  courseId: 'japanese-n5',
  unitId: 'ja-minna-u1',
  unitTitle: '1-bo‘lim',
  language: 'ja',
  level: 'N5',
  lessonNumber: 1,
  title: '1-Dars: Tanishuv',
  description: 'Oddiy gaplar',
  estimatedDurationMinutes: 15,
  steps: [
    {
      id: 'ja-phase4-l1-s1',
      type: 'learn',
      title: 'Material',
      estimatedMinutes: 5,
      learnData: { title: 'Material bosqichi', explanation: 'Izoh' },
    },
    {
      id: 'ja-phase4-l1-s2',
      type: 'practice',
      title: 'Mashq',
      estimatedMinutes: 5,
      practiceData: {
        instructions: 'Mashq',
        exercises: [
          {
            id: 'e1',
            type: 'multiple-choice',
            prompt: 'P1',
            options: ['A', 'B'],
            correctAnswer: 0,
          },
          {
            id: 'e2',
            type: 'multiple-choice',
            prompt: 'P2',
            options: ['A', 'B'],
            correctAnswer: 0,
          },
          {
            id: 'e3',
            type: 'multiple-choice',
            prompt: 'P3',
            options: ['A', 'B'],
            correctAnswer: 0,
          },
          {
            id: 'e4',
            type: 'multiple-choice',
            prompt: 'P4',
            options: ['A', 'B'],
            correctAnswer: 0,
          },
        ],
      },
    },
    {
      id: 'ja-phase4-l1-s4',
      type: 'test',
      title: 'Mondai Tinglash Testi',
      estimatedMinutes: 5,
      testData: {
        instructions: 'Tinglash',
        passingScorePercentage: 75,
        questions: [
          {
            id: 'tq1',
            question: 'Q1',
            options: ['A', 'B'],
            correctAnswerIndex: 0,
            explanation: 'E1',
          },
          {
            id: 'tq2',
            question: 'Q2',
            options: ['A', 'B'],
            correctAnswerIndex: 0,
            explanation: 'E2',
          },
        ],
      },
    },
  ],
};

function RouteProbe() {
  const loc = useLocation();
  return (
    <span data-testid="route-probe">
      {loc.pathname}
      {loc.search}
    </span>
  );
}

function renderPlayer(pathUrl = '/lesson/ja-phase4-l1') {
  return render(
    <MemoryRouter initialEntries={[pathUrl]}>
      <Routes>
        <Route path="/lesson/:lessonId" element={<LessonPlayerPage />} />
        <Route path="/jlpt" element={<RouteProbe />} />
        <Route path="/flashcards" element={<RouteProbe />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('LessonPlayerPage Phase 4 integrity', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    vi.clearAllMocks();
    vi.spyOn(LessonService, 'getLessonById').mockImplementation((id) =>
      id === 'ja-phase4-l1' ? sampleLesson : null,
    );
    vi.spyOn(LessonService, 'saveLessonProgress').mockResolvedValue(undefined);
    vi.spyOn(LessonService, 'completeLesson').mockResolvedValue(undefined as any);
    mocks.awardXP.mockResolvedValue(undefined);
    mocks.processCompletion.mockResolvedValue({ newCardsCount: 2, mistakesCount: 0 });
    mocks.logActivity.mockResolvedValue(undefined);
  });

  it('sets aria-current="step" on active step and disables locked steps', () => {
    renderPlayer();

    const learnBtn = screen.getByRole('button', { name: 'Material' });
    const practiceBtn = screen.getByRole('button', { name: 'Mashq' });
    const mondaiBtn = screen.getByRole('button', { name: 'Mondai Tinglash Testi' });

    expect(learnBtn).toHaveAttribute('aria-current', 'step');
    expect(practiceBtn).toBeDisabled();
    expect(mondaiBtn).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: /Furigana: ON/i }));
    expect(mocks.updateSettings).toHaveBeenCalledWith({ showFurigana: false });
  });

  it('supports retrying a failed step save via LessonSaveStatus banner', async () => {
    const saveSpy = vi
      .spyOn(LessonService, 'saveLessonProgress')
      .mockRejectedValueOnce(new Error('Network offline'))
      .mockResolvedValue(undefined);

    renderPlayer();
    fireEvent.click(screen.getByRole('button', { name: "Keyingi Qadamga O'tish" }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Natija saqlanmadi');
    expect(screen.getByTestId('learn-view')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Qayta saqlash/i }));
    await waitFor(() => expect(saveSpy).toHaveBeenCalledTimes(2));
    expect(await screen.findByTestId('practice-view')).toBeInTheDocument();
  });

  it('completes Learn -> Practice -> Test once and offers canonical Flashcards & Catalog routes', async () => {
    renderPlayer();

    fireEvent.click(screen.getByRole('button', { name: "Keyingi Qadamga O'tish" }));
    fireEvent.click(await screen.findByRole('button', { name: 'Pass practice' }));

    await waitFor(() =>
      expect(screen.getByRole('button', { name: "Keyingi Qadamga O'tish" })).toBeEnabled(),
    );
    fireEvent.click(screen.getByRole('button', { name: "Keyingi Qadamga O'tish" }));

    fireEvent.click(await screen.findByRole('button', { name: 'Pass test' }));
    expect(await screen.findByRole('heading', { name: 'Dars yakunlandi' })).toBeInTheDocument();
    expect(screen.getByText('6/6 (100%)')).toBeInTheDocument();

    const flashcardsLink = screen.getByRole('link', { name: /Fleshkartalarni takrorlash/i });
    expect(flashcardsLink).toHaveAttribute('href', '/flashcards?cardLang=ja');
    expect(screen.getByRole('link', { name: /Bugun sahifasiga/i })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: /Natijalarim/i })).toHaveAttribute('href', '/progress');
    expect(mocks.awardXP).toHaveBeenCalledTimes(1);
    expect(screen.getByText('+50 XP')).toBeInTheDocument();
    expect(mocks.logActivity).toHaveBeenCalledWith(
      expect.objectContaining({
        activityType: 'lesson',
        xpEarned: 50,
        skipXpAward: true,
      }),
      'student-p4',
    );

    fireEvent.click(screen.getByRole('button', { name: /Darsni qayta ko‘rish/i }));
    expect(await screen.findByTestId('learn-view')).toBeInTheDocument();
  });

  it('opens an accessible exit confirmation dialog with focus restoration when step has unsaved answers', async () => {
    renderPlayer();
    fireEvent.click(screen.getByRole('button', { name: "Keyingi Qadamga O'tish" }));
    expect(await screen.findByTestId('practice-view')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Select answer' }));

    const exitBtn = screen.getByRole('button', { name: 'Chiqish' });
    fireEvent.click(exitBtn);

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByText('Darsdan chiqasizmi?')).toBeInTheDocument();

    // Escape closes dialog and restores focus back to the Exit trigger
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(exitBtn));

    // Re-open and confirm leaving redirects back to catalog
    fireEvent.click(exitBtn);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Baribir chiqish' }));
    expect(await screen.findByTestId('route-probe')).toHaveTextContent('/jlpt?level=n5');
    expect(TestStepView).toBeTruthy();
    expect(PracticeStepView).toBeTruthy();
  });

  it('uses canonical semantic tokens without hardcoded palette colors in LessonPlayer files', () => {
    const files = [
      'src/pages/LessonPlayerPage.tsx',
      'src/components/lesson/LessonPlayerHeader.tsx',
      'src/components/lesson/LessonStepNavigation.tsx',
      'src/components/lesson/LessonSaveStatus.tsx',
      'src/components/lesson/PracticeStepView.tsx',
      'src/components/lesson/TestStepView.tsx',
      'src/components/lesson/LessonCompletionView.tsx',
      'src/components/lesson/FuriganaModeControl.tsx',
    ];
    for (const rel of files) {
      const source = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
      expect(source).not.toMatch(/\b(rose|amber|emerald|indigo|purple|teal|blue)-\d{2,3}\b/);
    }
  });
});
