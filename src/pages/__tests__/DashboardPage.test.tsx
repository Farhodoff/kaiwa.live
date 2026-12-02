import fs from 'node:fs';
import path from 'node:path';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import DashboardPage from '../DashboardPage';
import { LearningPathEngine } from '../../services/LearningPathEngine';

const data = vi.hoisted(() => ({
  language: 'uz' as 'uz' | 'en' | 'ja',
  loading: false,
  subjects: [] as { id: string; isArchived?: boolean }[],
  flashcards: [] as { id: string; subjectId: string; nextReviewDate: string; deletedAt?: string }[],
  targetLevel: 'N3',
  targetGoal: 'JLPT',
  user: { id: 'student-a' },
  setPrimaryFocus: vi.fn(),
}));

vi.mock('../../context/StudyPlannerContext', () => ({ useStudyData: () => data }));
vi.mock('../../context/LanguageContext', async () => {
  const actual = await vi.importActual<typeof import('../../context/LanguageContext')>(
    '../../context/LanguageContext',
  );
  return {
    ...actual,
    useLanguage: () => ({
      language: data.language,
      setLanguage: vi.fn(),
      t: (key: string, vars?: Record<string, string | number>) =>
        actual.translateKey(key, data.language, vars),
    }),
  };
});
vi.mock('../../services/LearningPathEngine', () => ({
  LearningPathEngine: { getLearningPathState: vi.fn() },
}));

const action = {
  nextAction: {
    title: 'N3 grammatika darsi',
    route: '/lesson/ja-n3-u1-l1',
    description: 'Grammatikani mustahkamlang.',
  },
};

const show = () =>
  render(
    <MemoryRouter>
      <DashboardPage />
    </MemoryRouter>,
  );

describe('JLPT Today page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    data.language = 'uz';
    data.flashcards = [];
    data.subjects = [];
    data.loading = false;
    data.targetLevel = 'N3';
    vi.mocked(LearningPathEngine.getLearningPathState).mockResolvedValue(action as any);
  });

  it('starts the recommended lesson and shows a clear daily routine', async () => {
    show();
    expect(await screen.findByText('N3 grammatika darsi')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Boshlash' })).toHaveAttribute(
      'href',
      '/lesson/ja-n3-u1-l1',
    );
    expect(screen.getByRole('heading', { name: 'Bugungi reja' })).toBeInTheDocument();
    expect(screen.queryByText(/\/180|tayyorgarligi:.*%/)).not.toBeInTheDocument();
  });

  it('prioritizes due reviews and excludes deleted and archived decks', async () => {
    data.subjects = [{ id: 'archived', isArchived: true }];
    data.flashcards = [
      { id: 'due', subjectId: 'active', nextReviewDate: '2020-01-01' },
      { id: 'deleted', subjectId: 'active', nextReviewDate: '2020-01-01', deletedAt: '2020-01-02' },
      { id: 'archived', subjectId: 'archived', nextReviewDate: '2020-01-01' },
      { id: 'future', subjectId: 'active', nextReviewDate: '2099-01-01' },
    ];
    show();
    expect(await screen.findByText('1 ta kartani takrorlang')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Takrorlashni boshlash' })).toHaveAttribute(
      'href',
      '/flashcards?study=all',
    );
  });

  it('keeps the primary JLPT lesson action when an extra speaking activity is recommended', async () => {
    vi.mocked(LearningPathEngine.getLearningPathState).mockResolvedValue({
      nextAction: { title: 'AI suhbat', route: '/speaking-coach' },
    } as any);
    show();
    await waitFor(() =>
      expect(screen.queryByText('Shaxsiy tavsiya yuklanmoqda…')).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('link', { name: 'Boshlash' })).toHaveAttribute(
      'href',
      '/jlpt?tab=lessons&level=N3',
    );
  });

  it('does not recommend an empty card session when there are no active cards', async () => {
    vi.mocked(LearningPathEngine.getLearningPathState).mockResolvedValue({
      nextAction: { title: 'VOCABULARY remediation', route: '/study-mode' },
    } as any);
    show();
    await waitFor(() =>
      expect(screen.queryByText('Shaxsiy tavsiya yuklanmoqda…')).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('link', { name: 'Boshlash' })).toHaveAttribute(
      'href',
      '/jlpt?tab=lessons&level=N3',
    );
  });

  it('keeps lessons and review links usable during recommendation failure and retries', async () => {
    vi.mocked(LearningPathEngine.getLearningPathState)
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(action as any);
    show();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Shaxsiy tavsiya yuklanmadi');
    expect(screen.getByRole('link', { name: 'Boshlash' })).toHaveAttribute(
      'href',
      '/jlpt?tab=lessons&level=N3',
    );

    const planList = screen.getByRole('list');
    const links = within(planList).getAllByRole('link');
    expect(links.map((el) => el.getAttribute('href'))).toEqual([
      '/flashcards',
      '/jlpt?tab=lessons&level=N3',
      '/jlpt?tab=listening&level=N3',
    ]);

    fireEvent.click(within(alert).getByRole('button', { name: 'Qayta urinish' }));
    expect(await screen.findByText('N3 grammatika darsi')).toBeInTheDocument();
    expect(LearningPathEngine.getLearningPathState).toHaveBeenCalledTimes(2);
  });

  it('keeps detailed results on the results page instead of repeating them on Today', async () => {
    show();
    await screen.findByText('N3 grammatika darsi');
    expect(screen.getByRole('heading', { name: 'Bugun' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Natijalarim/ })).toHaveAttribute('href', '/progress');
    expect(screen.queryByRole('heading', { name: 'Mashqlardagi natijalaringiz' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'O‘quv rejam' })).toBeNull();
  });

  it('does not load recommendations before study data is ready and shows accessible loading state', () => {
    data.loading = true;
    show();
    expect(screen.getByRole('status', { name: 'Yuklanmoqda' })).toBeInTheDocument();
    expect(LearningPathEngine.getLearningPathState).not.toHaveBeenCalled();
  });

  it('shows non-blocking accessible inline loading status while recommendation resolves', async () => {
    let resolveFn!: (v: unknown) => void;
    vi.mocked(LearningPathEngine.getLearningPathState).mockReturnValue(
      new Promise((resolve) => {
        resolveFn = resolve;
      }) as any,
    );
    show();
    expect(
      screen.getByRole('status', { name: 'Shaxsiy tavsiya yuklanmoqda…' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Bugungi reja' })).toBeInTheDocument();
    resolveFn(action);
    expect(await screen.findByText('N3 grammatika darsi')).toBeInTheDocument();
  });

  it('does not start an empty session suggested through the canonical review URL', async () => {
    vi.mocked(LearningPathEngine.getLearningPathState).mockResolvedValue({
      nextAction: { title: 'Review', route: '/flashcards?study=all' },
    } as any);
    show();
    await waitFor(() =>
      expect(screen.queryByText('Shaxsiy tavsiya yuklanmoqda…')).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('link', { name: 'Boshlash' })).toHaveAttribute(
      'href',
      '/jlpt?tab=lessons&level=N3',
    );
  });

  it('stores an optional exam date per student and restores it', async () => {
    const view = show();
    fireEvent.click(screen.getByText('Maqsadni o‘zgartirish'));
    fireEvent.change(screen.getByLabelText('Imtihon sanasi (ixtiyoriy)'), {
      target: { value: '2027-07-04' },
    });
    expect(localStorage.getItem('kaiwa_exam_date:student-a')).toBe('2027-07-04');
    view.unmount();
    show();
    fireEvent.click(screen.getByText('Maqsadni o‘zgartirish'));
    expect(screen.getByLabelText('Imtihon sanasi (ixtiyoriy)')).toHaveValue('2027-07-04');
    await screen.findByText('N3 grammatika darsi');
  });

  it('orders Review -> Lesson -> Listening steps and distinguishes saved-not-due vs empty cards', async () => {
    const view = show();
    await screen.findByText('N3 grammatika darsi');

    const items = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent('01');
    expect(items[0]).toHaveTextContent('Takrorlash');
    expect(items[0]).toHaveTextContent('Darslardan kartalar saqlab boshlang');
    expect(items[1]).toHaveTextContent('02');
    expect(items[1]).toHaveTextContent('Yangi dars');
    expect(items[2]).toHaveTextContent('03');
    expect(items[2]).toHaveTextContent('Tinglash');

    expect(within(items[0]).getByRole('link')).toHaveAttribute('href', '/flashcards');
    expect(within(items[1]).getByRole('link')).toHaveAttribute('href', '/lesson/ja-n3-u1-l1');
    expect(within(items[2]).getByRole('link')).toHaveAttribute(
      'href',
      '/jlpt?tab=listening&level=N3',
    );

    view.unmount();
    data.flashcards = [{ id: 'future', subjectId: 'active', nextReviewDate: '2099-01-01' }];
    show();
    await screen.findByText('N3 grammatika darsi');
    expect(
      screen.getByText('Kartalar saqlangan — hozircha takrorlash vaqti kelmagan'),
    ).toBeInTheDocument();
  });

  it('renders localized core copy in Uzbek, English, and Japanese', async () => {
    for (const [lang, expectedTitle, expectedPlan, expectedCta] of [
      ['uz', 'Bugun', 'Bugungi reja', 'Boshlash'],
      ['en', 'Today', 'Today’s plan', 'Start'],
      ['ja', '今日', '今日の学習プラン', '始める'],
    ] as const) {
      data.language = lang;
      const view = show();
      await screen.findByText('N3 grammatika darsi');
      expect(screen.getByRole('heading', { level: 1, name: expectedTitle })).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 2, name: expectedPlan })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: expectedCta })).toBeInTheDocument();
      view.unmount();
    }
  });

  it('uses canonical UI primitives, mobile touch-target classes, and clean landmarks/headings', async () => {
    const dashboardSource = fs.readFileSync(
      path.resolve(import.meta.dirname, '../DashboardPage.tsx'),
      'utf-8',
    );
    for (const primitive of [
      'PageHeader',
      'PrimaryAction',
      'SectionHeader',
      'LearningListItem',
      'LoadingState',
      'ErrorState',
    ]) {
      expect(dashboardSource).toContain(primitive);
    }

    show();
    await screen.findByText('N3 grammatika darsi');

    const h1s = screen.getAllByRole('heading', { level: 1 });
    expect(h1s).toHaveLength(1);
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: 'Maqsad va natijalar' })).toBeInTheDocument();

    const primaryCta = screen.getByRole('link', { name: 'Boshlash' });
    expect(primaryCta.className).toContain('min-h-12');
    expect(primaryCta.className).toContain('w-full');
    expect(primaryCta.className).toContain('sm:w-auto');

    const planLinks = within(screen.getByRole('list')).getAllByRole('link');
    for (const link of planLinks) {
      expect(link.className).toContain('min-h-14');
    }
  });
});
