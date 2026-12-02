import fs from 'node:fs';
import path from 'node:path';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MinnaLessonsExplorer from '../MinnaLessonsExplorer';
import * as LanguageContext from '../../../context/LanguageContext';

const fixture = vi.hoisted(() => ({
  language: 'uz' as 'uz' | 'en' | 'ja',
  userId: 'learner-1',
}));

vi.mock('../../../context/StudyPlannerContext', () => ({
  useStudyData: () => ({ user: { id: fixture.userId } }),
}));

vi.mock('../../../context/LanguageContext', async () => {
  const actual = await vi.importActual<typeof import('../../../context/LanguageContext')>(
    '../../../context/LanguageContext',
  );
  return {
    ...actual,
    useLanguage: () => ({
      language: fixture.language,
      setLanguage: vi.fn(),
      t: (key: string, vars?: Record<string, string | number>) =>
        actual.translateKey(key, fixture.language, vars),
    }),
  };
});

function Probe() {
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <div>
      <span data-testid="location-probe">
        {location.pathname}
        {location.search}
      </span>
      <button type="button" onClick={() => navigate(-1)}>
        Back
      </button>
    </div>
  );
}

function renderExplorer(initialUrl = '/jlpt?tab=lessons&level=n5', props = {}) {
  return render(
    <MemoryRouter initialEntries={[initialUrl]}>
      <Routes>
        <Route
          path="/jlpt"
          element={
            <>
              <MinnaLessonsExplorer {...props} />
              <Probe />
            </>
          }
        />
        <Route path="/lesson/:lessonId" element={<Probe />} />
        <Route path="/speaking-coach" element={<Probe />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('MinnaLessonsExplorer catalog', () => {
  beforeEach(() => {
    localStorage.clear();
    fixture.language = 'uz';
    fixture.userId = 'learner-1';
  });

  it('renders N5 curriculum catalog without fake progress and highlights first uncompleted lesson', () => {
    renderExplorer('/jlpt?level=n5');

    expect(screen.getByText('25 ta dars')).toBeInTheDocument();
    expect(screen.getByText(/0\/25 dars yakunlandi/)).toBeInTheDocument();
    expect(screen.getByText('Keyingi darsni boshlash')).toBeInTheDocument();
  });

  it('prioritizes an in-progress lesson in ContinueLessonPanel using real LessonService progress', () => {
    localStorage.setItem(
      'study_planner_lesson_progress_learner-1_ja-minna-l2',
      JSON.stringify({
        lessonId: 'ja-minna-l2',
        userId: 'learner-1',
        currentStepIndex: 1,
        completedStepIds: ['ja-minna-l2-s1'],
        isCompleted: false,
        progressionVersion: 1,
        stepResults: {
          'ja-minna-l2-s1': { type: 'learn', score: 0, total: 0, percentage: 100, passed: true },
        },
      }),
    );

    renderExplorer('/jlpt?level=n5');
    expect(screen.getByRole('button', { name: /Darsni davom ettirish/i })).toBeInTheDocument();
    expect(screen.getAllByText('1/4 bosqich').length).toBeGreaterThanOrEqual(1);
  });

  it('syncs level, unit, listening filter, and search query with URL and supports Back navigation', () => {
    renderExplorer('/jlpt?tab=lessons&level=n5');

    fireEvent.click(screen.getByRole('button', { name: '6–10-darslar' }));
    expect(screen.getByTestId('location-probe')).toHaveTextContent('unit=ja-minna-u2');
    expect(screen.getByText('5 ta dars')).toBeInTheDocument();

    const search = screen.getByRole('textbox', { name: /Dars yoki grammatikani qidirish/i });
    fireEvent.change(search, { target: { value: 'Na-sifatlar' } });
    expect(screen.getByTestId('location-probe')).toHaveTextContent('q=Na-sifatlar');
    expect(screen.getByText('1 ta dars')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByTestId('location-probe')).toHaveTextContent('/jlpt?tab=lessons&level=n5');
    expect(screen.getByText('25 ta dars')).toBeInTheDocument();
  });

  it('supports mondai_listening filter and clears empty search filters cleanly', () => {
    renderExplorer('/jlpt?level=n4');

    fireEvent.click(screen.getByRole('button', { name: 'Tinglash' }));
    expect(screen.getByTestId('location-probe')).toHaveTextContent('unit=mondai_listening');

    const search = screen.getByRole('textbox', { name: /Dars yoki grammatikani qidirish/i });
    fireEvent.change(search, { target: { value: 'topilmaydigan-soz-xyz' } });
    expect(screen.getByText("Qidiruvingiz bo'yicha darslar topilmadi.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Filtrlarni tozalash' }));
    expect(screen.getByText('25 ta dars')).toBeInTheDocument();
    expect(screen.getByTestId('location-probe')).not.toHaveTextContent('unit=');
    expect(screen.getByTestId('location-probe')).not.toHaveTextContent('q=');
  });

  it('lets learners explicitly open N4/N3/N2/N1 lessons and adapts UI chrome to EN/JA without changing curriculum titles', () => {
    fixture.language = 'en';
    renderExplorer('/jlpt?level=n4');

    expect(screen.getByRole('textbox', { name: 'Search lessons or grammar' })).toBeInTheDocument();
    expect(screen.getByText('25 lessons')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /26-Dars.*start lesson/i }));
    expect(screen.getByTestId('location-probe')).toHaveTextContent('/lesson/ja-minna-l26');
  });

  it('filters lessons by completion status (not-started, in-progress, completed) and syncs with URL', () => {
    localStorage.setItem(
      'study_planner_lesson_progress_learner-1_ja-minna-l1',
      JSON.stringify({
        lessonId: 'ja-minna-l1',
        userId: 'learner-1',
        currentStepIndex: 3,
        completedStepIds: ['ja-minna-l1-s1'],
        isCompleted: true,
        quizScore: { score: 10, total: 10, percentage: 100 },
      }),
    );
    localStorage.setItem(
      'study_planner_lesson_progress_learner-1_ja-minna-l2',
      JSON.stringify({
        lessonId: 'ja-minna-l2',
        userId: 'learner-1',
        currentStepIndex: 1,
        completedStepIds: ['ja-minna-l2-s1'],
        isCompleted: false,
        progressionVersion: 1,
        stepResults: {
          'ja-minna-l2-s1': { type: 'learn', score: 0, total: 0, percentage: 100, passed: true },
        },
      }),
    );

    renderExplorer('/jlpt?level=n5');

    fireEvent.click(screen.getByRole('radio', { name: 'Tugallangan' }));
    expect(screen.getByTestId('location-probe')).toHaveTextContent('status=completed');
    expect(screen.getByText('1 ta dars')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: 'Davom etmoqda' }));
    expect(screen.getByTestId('location-probe')).toHaveTextContent('status=in-progress');
    expect(screen.getByText('1 ta dars')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: 'Boshlanmagan' }));
    expect(screen.getByTestId('location-probe')).toHaveTextContent('status=not-started');
    expect(screen.getByText('23 ta dars')).toBeInTheDocument();
  });

  it('renders standalone PageHeader, loading skeleton, and error retry states cleanly', () => {
    const onRetry = vi.fn();
    const loadingView = renderExplorer('/jlpt?level=n5', { loading: true });
    expect(
      screen.getByRole('heading', { level: 1, name: 'Yapon tili darslari' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Yuklanmoqda...' })).toBeInTheDocument();
    loadingView.unmount();

    renderExplorer('/jlpt?level=n5', {
      error: 'Katalog yuklanmadi',
      onRetry,
    });
    expect(screen.getByRole('alert')).toHaveTextContent('Katalog yuklanmadi');
    fireEvent.click(screen.getByRole('button', { name: 'Qayta urinish' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('uses canonical semantic tokens without hardcoded palette color classes', () => {
    const files = [
      'src/components/jlpt/MinnaLessonsExplorer.tsx',
      'src/components/jlpt/lessons/LessonLevelSelector.tsx',
      'src/components/jlpt/lessons/LessonUnitTabs.tsx',
      'src/components/jlpt/lessons/ContinueLessonPanel.tsx',
      'src/components/jlpt/lessons/LessonCatalogItem.tsx',
    ];
    for (const rel of files) {
      const source = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
      expect(source).not.toMatch(/\b(rose|amber|emerald|indigo|purple|teal|blue)-\d{2,3}\b/);
    }
    expect(LanguageContext).toBeTruthy();
  });
});
