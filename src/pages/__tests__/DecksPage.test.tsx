import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import DecksPage from '../DecksPage';

const fixture = vi.hoisted(() => ({
  language: 'uz' as 'uz' | 'en' | 'ja',
  user: { id: 'student-1', email: 'student@example.com' } as { id: string; email: string } | null,
  subjects: [
    { id: 'n5', name: 'JLPT N5', color: '#10b981', isArchived: false, schedule: [] },
    { id: 'archived-deck', name: 'Arxiv', color: '#999', isArchived: true, schedule: [] },
  ],
  flashcards: [] as Array<{
    id: string;
    subjectId: string;
    front: string;
    back: string;
    interval: number;
    repetitions: number;
    easeFactor: number;
    nextReviewDate: string;
    deletedAt?: string;
  }>,
  reviewFlashcard: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../../context/StudyPlannerContext', () => ({
  useStudyData: () => ({
    user: fixture.user,
    subjects: fixture.subjects,
    flashcards: fixture.flashcards,
    loading: false,
    importFlashcards: vi.fn(),
    addSubject: vi.fn(),
    updateSubject: vi.fn(),
    deleteSubject: vi.fn(),
    addFlashcardsBatch: vi.fn(),
    reviewFlashcard: fixture.reviewFlashcard,
    updateFlashcard: vi.fn(),
    deleteFlashcard: vi.fn(),
    refreshData: vi.fn(),
  }),
}));

vi.mock('../../context/LanguageContext', async () => {
  const actual = await vi.importActual<typeof import('../../context/LanguageContext')>(
    '../../context/LanguageContext',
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

vi.mock('../../hooks/useSEO', () => ({ useSEO: vi.fn() }));
vi.mock('../../hooks/useFlashcardImport', () => ({
  useFlashcardImport: () => ({
    handleImport: vi.fn(),
    downloadTemplate: vi.fn(),
    isImporting: false,
  }),
}));
vi.mock('../../services/PresetDeckService', () => ({
  PresetDeckService: { getStandaloneAlbums: vi.fn().mockResolvedValue([]) },
}));
vi.mock('../../utils/audioTts', () => ({ speakText: vi.fn() }));

function LocationProbe() {
  const location = useLocation();
  return <span data-testid="location-probe">{`${location.pathname}${location.search}`}</span>;
}

function renderDecks(initialPath = '/flashcards') {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <LocationProbe />
      <Routes>
        <Route path="/flashcards" element={<DecksPage />} />
        <Route path="/dashboard" element={<div>Dashboard</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('DecksPage Review Flow & URL Integrity', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fixture.language = 'uz';
    fixture.subjects = [
      { id: 'n5', name: 'JLPT N5', color: '#10b981', isArchived: false, schedule: [] },
      { id: 'archived-deck', name: 'Arxiv', color: '#999', isArchived: true, schedule: [] },
    ];
    fixture.flashcards = [
      {
        id: 'due-1',
        subjectId: 'n5',
        front: '水',
        back: 'Suv',
        interval: 1,
        repetitions: 1,
        easeFactor: 2.5,
        nextReviewDate: '2020-01-01T00:00:00.000Z',
      },
      {
        id: 'new-1',
        subjectId: 'n5',
        front: '火',
        back: 'Olov',
        interval: 0,
        repetitions: 0,
        easeFactor: 2.5,
        nextReviewDate: '2020-01-01T00:00:00.000Z',
      },
      {
        id: 'deleted-1',
        subjectId: 'n5',
        front: '風',
        back: 'Shamol',
        interval: 1,
        repetitions: 1,
        easeFactor: 2.5,
        nextReviewDate: '2020-01-01T00:00:00.000Z',
        deletedAt: '2020-01-02T00:00:00.000Z',
      },
      {
        id: 'archived-card',
        subjectId: 'archived-deck',
        front: '山',
        back: 'Tog‘',
        interval: 1,
        repetitions: 1,
        easeFactor: 2.5,
        nextReviewDate: '2020-01-01T00:00:00.000Z',
      },
    ];
  });

  it('shows real due/new/total breakdown from buildDailyStudyQueue excluding deleted/archived', () => {
    renderDecks('/flashcards');
    expect(screen.getByText('Muddati kelgan: 1')).toBeInTheDocument();
    expect(screen.getByText('Yangi: 1')).toBeInTheDocument();
    expect(screen.getByText('Sessiyada: 2')).toBeInTheDocument();
  });

  it('opens /flashcards?study=all directly and preserves tab and lang when closing', async () => {
    renderDecks('/flashcards?tab=srs&lang=ja&study=all');

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByTestId('study-card')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /To'plamlarga qaytish/i }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByTestId('location-probe')).toHaveTextContent('/flashcards?tab=srs&lang=ja');
  });

  it('shows safe empty/invalid state for unknown or archived subjectId without starting a session', async () => {
    const view = renderDecks('/flashcards?study=unknown-deck-id');
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText("To'plam mavjud emas yoki arxivlangan")).toBeInTheDocument();
    expect(screen.queryByTestId('study-card')).toBeNull();
    view.unmount();

    renderDecks('/flashcards?study=archived-deck');
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText("To'plam mavjud emas yoki arxivlangan")).toBeInTheDocument();
    expect(screen.queryByTestId('study-card')).toBeNull();
  });

  it('does not allow starting study for archived decks from the Archived sub-tab', () => {
    renderDecks('/flashcards');
    fireEvent.click(screen.getByRole('radio', { name: /Arxiv/i }));
    expect(screen.getByRole('heading', { name: 'Arxiv' })).toBeInTheDocument();
    const deckLinks = document.querySelectorAll('a[href="/flashcards?study=archived-deck"]');
    expect(deckLinks).toHaveLength(0);
  });

  it('supports accessible WAI-ARIA tabs with keyboard navigation and URL sync', () => {
    renderDecks('/flashcards');
    const tablist = screen.getByRole('tablist', { name: 'Takrorlash bo‘limlari' });
    const tabs = within(tablist).getAllByRole('tab');
    expect(tabs).toHaveLength(4);
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    expect(tabs[0].className).toContain('min-h-12');

    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    expect(tabs[1]).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('location-probe')).toHaveTextContent('/flashcards?tab=library');

    fireEvent.keyDown(tabs[1], { key: 'End' });
    expect(tabs[3]).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('location-probe')).toHaveTextContent('/flashcards?tab=mistakes');
  });

  it('shows calm non-dead-end guidance when saved cards exist but none are due', () => {
    fixture.flashcards = [
      {
        id: 'future-only',
        subjectId: 'n5',
        front: '森',
        back: 'O‘rmon',
        interval: 6,
        repetitions: 2,
        easeFactor: 2.5,
        nextReviewDate: '2099-01-01T00:00:00.000Z',
      },
    ];
    renderDecks('/flashcards');
    expect(screen.getByText('Hozircha muddati kelgan karta yo‘q')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Xatolar daftari/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Darslarga o‘tish/i })).toHaveAttribute(
      'href',
      '/jlpt?tab=lessons',
    );
  });

  it('keeps Japanese flashcards visible when UI query uses lang=en and filters only via cardLang', async () => {
    fixture.language = 'en';
    fixture.subjects = [
      { id: 'n5', name: 'JLPT N5', color: '#10b981', isArchived: false, schedule: [] },
      { id: 'en-vocab', name: 'English Core', color: '#3b82f6', isArchived: false, schedule: [] },
    ];
    fixture.flashcards = [
      {
        id: 'ja-only',
        subjectId: 'n5',
        front: '食べる',
        back: 'To eat',
        interval: 1,
        repetitions: 1,
        easeFactor: 2.5,
        nextReviewDate: '2020-01-01T00:00:00.000Z',
      },
      {
        id: 'en-only',
        subjectId: 'en-vocab',
        front: 'Meticulous',
        back: 'Sinchkov',
        interval: 1,
        repetitions: 1,
        easeFactor: 2.5,
        nextReviewDate: '2020-01-01T00:00:00.000Z',
      },
    ];

    const first = renderDecks('/flashcards?lang=en&study=all');
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByTestId('study-card')).toHaveTextContent('食べる');
    expect(screen.getByText(/1 \/ 2/)).toBeInTheDocument();
    first.unmount();

    renderDecks('/flashcards?tab=srs&lang=en&cardLang=en&study=all');
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByTestId('study-card')).toHaveTextContent('Meticulous');
    expect(screen.getByText(/1 \/ 1/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Back to decks/i }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByTestId('location-probe')).toHaveTextContent(
      '/flashcards?tab=srs&lang=en&cardLang=en',
    );
  });
});
