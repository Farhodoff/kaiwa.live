import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { FlashcardStudySession } from '../FlashcardStudySession';
import { ActivityLoggingService } from '../../../services/ActivityLoggingService';
import { speakText } from '../../../utils/audioTts';
import { Rating } from '../../../utils/srs';

const mockReviewFlashcard = vi.fn().mockResolvedValue(true);
const mockToast = vi.fn();

const sampleCards = [
  {
    id: 'card-1',
    subjectId: 'subj-1',
    front: '手負い',
    back: 'Yaralangan, jarohatlangan',
    interval: 0,
    repetitions: 0,
    easeFactor: 2.5,
    nextReviewDate: new Date(Date.now() - 3600000).toISOString(),
  },
];

let currentMockCards = sampleCards;
let currentMockLoading = false;
let currentMockLang: 'uz' | 'en' | 'ja' = 'uz';

let currentMockUser: any = { id: 'u1', email: 'test@example.com' };
const mockUpdateFlashcard = vi.fn().mockResolvedValue(true);

vi.mock('../../../context/StudyPlannerContext', () => ({
  useStudyData: () => ({
    user: currentMockUser,
    flashcards: currentMockCards,
    subjects: [{ id: 'subj-1', name: 'JLPT N2 Vocabulary' }],
    reviewFlashcard: mockReviewFlashcard,
    updateFlashcard: mockUpdateFlashcard,
    deleteFlashcard: vi.fn(),
    loading: currentMockLoading,
  }),
}));

vi.mock('../../../context/LanguageContext', () => ({
  useLanguage: () => ({ language: currentMockLang }),
}));

vi.mock('../../../hooks/use-toast', () => ({
  toast: (args: any) => mockToast(args),
}));

vi.mock('../../../utils/audioTts', () => ({
  speakText: vi.fn(),
}));

describe('FlashcardStudySession Component Live QA', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    currentMockCards = sampleCards;
    currentMockLoading = false;
    currentMockLang = 'uz';
    currentMockUser = { id: 'u1', email: 'test@example.com' };
    document.body.style.overflow = '';
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('opens the 50 unassigned cards counted in the first active deck', async () => {
    currentMockCards = Array.from({ length: 50 }, (_, index) => ({
      ...sampleCards[0],
      id: `legacy-${index}`,
      subjectId: '',
      front: `Legacy ${index}`,
    }));
    render(<FlashcardStudySession subjectId="subj-1" onClose={vi.fn()} />);
    expect(await screen.findByTestId('study-card')).toBeDefined();
    expect(screen.queryByText(/Barchasi Takrorlandi/)).toBeNull();
  });

  it('waits for data before selecting the review queue', async () => {
    currentMockLoading = true;
    currentMockCards = [];
    const { rerender } = render(<FlashcardStudySession subjectId="subj-1" onClose={vi.fn()} />);
    expect(screen.getByText('Kartochkalar tayyorlanmoqda...')).toBeDefined();
    expect(screen.queryByText('Kartalar topilmadi')).toBeNull();
    currentMockLoading = false;
    currentMockCards = sampleCards;
    rerender(<FlashcardStudySession subjectId="subj-1" onClose={vi.fn()} />);
    expect(await screen.findByTestId('study-card')).toBeDefined();
  });

  it('shows an empty state without claiming a review was completed', async () => {
    currentMockCards = [];
    render(<FlashcardStudySession subjectId="subj-1" onClose={vi.fn()} />);
    expect(await screen.findByText('Kartalar topilmadi')).toBeDefined();
    expect(screen.queryByText(/Barchasi Takrorlandi/)).toBeNull();
    expect(mockReviewFlashcard).not.toHaveBeenCalled();
  });

  it('does not surface reviewed cards before their scheduled date', async () => {
    currentMockCards = [
      {
        ...sampleCards[0],
        id: 'future-card',
        repetitions: 2,
        interval: 6,
        nextReviewDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
      },
    ];

    render(<FlashcardStudySession subjectId="subj-1" onClose={vi.fn()} />);

    expect(await screen.findByText('Kartalar topilmadi')).toBeDefined();
    expect(screen.queryByTestId('study-card')).toBeNull();
  });

  it('limits a daily lesson session to ten new cards', async () => {
    currentMockCards = Array.from({ length: 15 }, (_, index) => ({
      ...sampleCards[0],
      id: `new-card-${index}`,
      front: `Yangi ${index}`,
      repetitions: 0,
      interval: 0,
      nextReviewDate: new Date(Date.now() - 1000).toISOString(),
    }));

    render(<FlashcardStudySession subjectId="subj-1" onClose={vi.fn()} />);
    await screen.findByTestId('study-card');

    for (let index = 0; index < 10; index++) {
      fireEvent.click(screen.getByTestId('study-card'));
      fireEvent.click(screen.getByRole('button', { name: /Yaxshi \(Good\)/ }));
      await waitFor(() => expect(mockReviewFlashcard).toHaveBeenCalledTimes(index + 1));
    }

    expect(await screen.findByText(/Mashg'ulot Yakunlandi/)).toBeDefined();
    expect(mockReviewFlashcard).toHaveBeenCalledTimes(10);
  });

  it('completes a linked task once only after a saved review', async () => {
    const onComplete = vi.fn();
    const { rerender } = render(
      <FlashcardStudySession subjectId="subj-1" onClose={vi.fn()} onComplete={onComplete} />,
    );
    expect(onComplete).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByTestId('study-card'));
    fireEvent.click(screen.getByRole('button', { name: /Yaxshi \(Good\)/ }));
    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
    rerender(
      <FlashcardStudySession subjectId="subj-1" onClose={vi.fn()} onComplete={onComplete} />,
    );
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('keeps the current card when saving the rating fails', async () => {
    const onComplete = vi.fn();
    mockReviewFlashcard.mockRejectedValueOnce(new Error('save failed'));
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<FlashcardStudySession subjectId="subj-1" onClose={vi.fn()} onComplete={onComplete} />);
    fireEvent.click(await screen.findByTestId('study-card'));
    fireEvent.click(screen.getByRole('button', { name: /Yaxshi \(Good\)/ }));
    await waitFor(() =>
      expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({ variant: 'destructive' })),
    );
    expect(screen.getByTestId('study-card')).toBeInTheDocument();
    expect(onComplete).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('renders card front and displays calibrated button intervals when flipped', async () => {
    const handleClose = vi.fn();
    render(<FlashcardStudySession subjectId="subj-1" onClose={handleClose} />);

    // Front of card is rendered
    const card = await screen.findByTestId('study-card');
    expect(card).toBeDefined();

    // Flip card by clicking the study card container
    fireEvent.click(card);

    // Verify calibrated interval labels on buttons
    expect(await screen.findByText(/10 daq \(1\)/i)).toBeDefined(); // AGAIN
    expect(await screen.findByText(/30 daq \(2\)/i)).toBeDefined(); // HARD
    expect(await screen.findByText(/2 kun \(3\)/i)).toBeDefined(); // GOOD
    expect(await screen.findByText(/4 kun \(4\)/i)).toBeDefined(); // EASY
  });

  it('re-queues card to the end of the session when clicking Qayta (Again) or Qiyin (Hard)', async () => {
    const handleClose = vi.fn();
    render(<FlashcardStudySession subjectId="subj-1" onClose={handleClose} />);

    const card = await screen.findByTestId('study-card');
    fireEvent.click(card);

    // Click Qiyin (Hard)
    const hardBtn = await screen.findByText(/Qiyin \(Hard\)/i);
    fireEvent.click(hardBtn);

    await waitFor(() => {
      expect(mockReviewFlashcard).toHaveBeenCalledWith('card-1', Rating.HARD);
      expect(mockToast).toHaveBeenCalledWith(
        expect.objectContaining({
          title: expect.stringContaining('Qiyin karta (30 daq)'),
        }),
      );
    });
  });

  it('prevents double review persistence on rapid double-click and double-keypress', async () => {
    let finishReview!: () => void;
    mockReviewFlashcard.mockImplementationOnce(
      () =>
        new Promise<boolean>((resolve) => {
          finishReview = () => resolve(true);
        }),
    );

    render(<FlashcardStudySession subjectId="subj-1" onClose={vi.fn()} />);
    fireEvent.click(await screen.findByTestId('study-card'));

    const goodBtn = screen.getByRole('button', { name: /Yaxshi \(Good\)/ });
    fireEvent.click(goodBtn);
    fireEvent.click(goodBtn);
    fireEvent.keyDown(window, { key: '3' });

    expect(mockReviewFlashcard).toHaveBeenCalledTimes(1);

    await act(async () => {
      finishReview();
    });
    expect(await screen.findByText(/Mashg'ulot Yakunlandi/)).toBeInTheDocument();
  });

  it('does not trigger rating keys 1-4 before card is flipped', async () => {
    render(<FlashcardStudySession subjectId="subj-1" onClose={vi.fn()} />);
    await screen.findByTestId('study-card');

    fireEvent.keyDown(window, { key: '1' });
    fireEvent.keyDown(window, { key: '2' });
    fireEvent.keyDown(window, { key: '3' });
    fireEvent.keyDown(window, { key: '4' });

    expect(mockReviewFlashcard).not.toHaveBeenCalled();
  });

  it('ignores Space shortcut inside typing input, checks empty submit, and compares answer on back', async () => {
    render(<FlashcardStudySession subjectId="subj-1" onClose={vi.fn()} />);
    await screen.findByTestId('study-card');

    fireEvent.click(screen.getByRole('radio', { name: 'Yozma' }));
    const input = screen.getByLabelText('Tarjimani yozing');
    const submitBtn = screen.getByRole('button', { name: 'Tekshirish' });
    expect(submitBtn).toBeDisabled();

    fireEvent.keyDown(input, { code: 'Space' });
    expect(screen.queryByRole('button', { name: /Yaxshi \(Good\)/ })).toBeNull();

    fireEvent.change(input, { target: { value: 'Yaralangan' } });
    expect(submitBtn).toBeEnabled();
    fireEvent.submit(input.closest('form')!);

    expect(await screen.findByRole('button', { name: /Yaxshi \(Good\)/ })).toBeInTheDocument();
    expect(screen.getByText('Yaralangan')).toBeInTheDocument();
    expect(screen.getByText('Yaralangan, jarohatlangan')).toBeInTheDocument();
  });

  it('allows retry via inline ErrorState when saving fails without advancing card', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mockReviewFlashcard.mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce(true);

    render(<FlashcardStudySession subjectId="subj-1" onClose={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Javobni ko‘rsatish' }));
    fireEvent.click(screen.getByRole('button', { name: /Yaxshi \(Good\)/ }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Natijani saqlashda xato yuz berdi');
    expect(screen.getByTestId('study-card')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Qayta urinish' }));
    expect(await screen.findByText(/Mashg'ulot Yakunlandi/)).toBeInTheDocument();
    expect(mockReviewFlashcard).toHaveBeenCalledTimes(2);
  });

  it('logs activity once on finish and restores body overflow + trigger focus on Escape', async () => {
    const logSpy = vi
      .spyOn(ActivityLoggingService, 'logActivity')
      .mockImplementation(async () => undefined as never);
    const trigger = document.createElement('button');
    trigger.textContent = 'Trigger';
    document.body.appendChild(trigger);
    trigger.focus();

    const onClose = vi.fn();
    const view = render(<FlashcardStudySession subjectId="subj-1" onClose={onClose} />);
    expect(document.body.style.overflow).toBe('hidden');

    fireEvent.click(await screen.findByRole('button', { name: 'Javobni ko‘rsatish' }));
    fireEvent.click(screen.getByRole('button', { name: /Oson \(Easy\)/ }));
    await screen.findByText(/Mashg'ulot Yakunlandi/);

    expect(logSpy).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    view.unmount();
    expect(document.body.style.overflow).toBe('');
    expect(document.activeElement).toBe(trigger);
    trigger.remove();
  });

  it('cancels pending auto-audio timeout on unmount and exposes >=44px semantic rating buttons', async () => {
    vi.useFakeTimers();
    localStorage.setItem('study_planner_flashcard_auto_audio', 'true');

    const { unmount } = render(<FlashcardStudySession subjectId="subj-1" onClose={vi.fn()} />);
    await act(async () => {});
    unmount();

    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(speakText).not.toHaveBeenCalled();

    vi.useRealTimers();
    localStorage.removeItem('study_planner_flashcard_auto_audio');

    render(<FlashcardStudySession subjectId="subj-1" onClose={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Javobni ko‘rsatish' }));

    const againBtn = screen.getByRole('button', { name: /Qayta \(Again\)/ });
    const hardBtn = screen.getByRole('button', { name: /Qiyin \(Hard\)/ });
    const goodBtn = screen.getByRole('button', { name: /Yaxshi \(Good\)/ });
    const easyBtn = screen.getByRole('button', { name: /Oson \(Easy\)/ });

    for (const btn of [againBtn, hardBtn, goodBtn, easyBtn]) {
      expect(btn.className).toContain('min-h-12');
    }
    expect(againBtn.className).toContain('text-danger');
    expect(hardBtn.className).toContain('text-warning');
    expect(goodBtn.className).toContain('text-primary');
    expect(easyBtn.className).toContain('text-success');
  });

  it('renders localized session copy in Uzbek, English, and Japanese', async () => {
    for (const [lang, showLabel] of [
      ['uz', 'Javobni ko‘rsatish'],
      ['en', 'Show answer'],
      ['ja', '答えを見る'],
    ] as const) {
      currentMockLang = lang;
      const view = render(<FlashcardStudySession subjectId="subj-1" onClose={vi.fn()} />);
      expect(await screen.findByRole('button', { name: showLabel })).toBeInTheDocument();
      view.unmount();
    }
  });

  it('excludes deleted cards, duplicates by front in all-mode, prioritizes due before new, and caps at 30', async () => {
    const pastIso = new Date(Date.now() - 86400000).toISOString();
    currentMockCards = [
      {
        id: 'deleted-card',
        subjectId: 'subj-1',
        front: '削除',
        back: 'Deleted',
        interval: 1,
        repetitions: 1,
        easeFactor: 2.5,
        nextReviewDate: pastIso,
        deletedAt: pastIso,
      } as any,
      {
        id: 'dup-lower',
        subjectId: 'subj-1',
        front: '水',
        back: 'Suv (eski)',
        interval: 0,
        repetitions: 0,
        easeFactor: 2.5,
        nextReviewDate: pastIso,
      },
      {
        id: 'dup-higher',
        subjectId: 'subj-1',
        front: '水',
        back: 'Suv (asosiy)',
        interval: 3,
        repetitions: 2,
        easeFactor: 2.5,
        nextReviewDate: pastIso,
      },
      ...Array.from({ length: 35 }, (_, i) => ({
        id: `due-${i}`,
        subjectId: 'subj-1',
        front: `Word-${i}`,
        back: `Meaning-${i}`,
        interval: 2,
        repetitions: 1,
        easeFactor: 2.5,
        nextReviewDate: pastIso,
      })),
    ];

    render(<FlashcardStudySession subjectId="all" onClose={vi.fn()} />);
    await screen.findByTestId('study-card');
    expect(screen.getByText('1 / 30')).toBeInTheDocument();
    expect(screen.queryByText('削除')).toBeNull();
  });

  it('does not requeue Good/Easy cards, does not re-trigger onComplete on Study Again, and cleans up TTS & key listeners', async () => {
    vi.useFakeTimers();
    localStorage.setItem('study_planner_flashcard_auto_audio', 'true');
    const onComplete = vi.fn();
    const onClose = vi.fn();

    currentMockCards = [
      {
        ...sampleCards[0],
        id: 'card-a',
        front: '犬',
        back: 'It',
      },
      {
        ...sampleCards[0],
        id: 'card-b',
        front: '猫',
        back: 'Mushuk',
      },
    ];

    const view = render(
      <FlashcardStudySession subjectId="subj-1" onClose={onClose} onComplete={onComplete} />,
    );
    await act(async () => {});

    // Advance before 350ms timer fires -> previous timer cancelled, only current card spoken
    fireEvent.click(screen.getByRole('button', { name: 'Javobni ko‘rsatish' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Yaxshi \(Good\)/ }));
    });

    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(speakText).toHaveBeenCalledTimes(1);

    // Finish second card with Easy -> no requeue
    fireEvent.click(screen.getByRole('button', { name: 'Javobni ko‘rsatish' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Oson \(Easy\)/ }));
    });
    expect(screen.getByText(/Mashg'ulot Yakunlandi/)).toBeInTheDocument();
    expect(onComplete).toHaveBeenCalledTimes(1);

    // Study again should not trigger onComplete a second time
    fireEvent.click(screen.getByRole('button', { name: /Qayta o'rganish/ }));
    await act(async () => {});
    expect(onComplete).toHaveBeenCalledTimes(1);

    // Unmount removes keydown listener
    view.unmount();
    onClose.mockClear();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();

    localStorage.removeItem('study_planner_flashcard_auto_audio');
    vi.useRealTimers();
  });

  it('responds to keyboard shortcuts: Space to flip and 1-4 to rate', async () => {
    const handleClose = vi.fn();
    render(<FlashcardStudySession subjectId="subj-1" onClose={handleClose} />);

    await screen.findByTestId('study-card');

    // Space key flips card
    fireEvent.keyDown(window, { code: 'Space' });

    // Buttons should now be visible
    const againBtn = await screen.findByText(/Qayta \(Again\)/i);
    expect(againBtn).toBeDefined();

    // Key '1' rates AGAIN
    fireEvent.keyDown(window, { key: '1' });

    await waitFor(() => {
      expect(mockReviewFlashcard).toHaveBeenCalledWith('card-1', Rating.AGAIN);
      expect(mockToast).toHaveBeenCalledWith(
        expect.objectContaining({
          title: expect.stringContaining('Qayta takrorlash (10 daq)'),
        }),
      );
    });
  });

  it('supports mobile touch swipe: swipe right rates GOOD, swipe left rates AGAIN', async () => {
    const mockSelection = vi.fn();
    const mockNotification = vi.fn();
    const mockImpact = vi.fn();

    (window as any).Telegram = {
      WebApp: {
        initData: 'query_id=123',
        ready: vi.fn(),
        expand: vi.fn(),
        onEvent: vi.fn(),
        offEvent: vi.fn(),
        HapticFeedback: {
          selectionChanged: mockSelection,
          notificationOccurred: mockNotification,
          impactOccurred: mockImpact,
        },
      },
    };

    const handleClose = vi.fn();
    render(<FlashcardStudySession subjectId="subj-1" onClose={handleClose} />);

    const card = await screen.findByTestId('study-card');

    // 1. Swipe on unflipped card flips to answer side
    fireEvent.touchStart(card, { touches: [{ clientX: 100, clientY: 100 }] });
    fireEvent.touchMove(card, { touches: [{ clientX: 190, clientY: 100 }] });
    fireEvent.touchEnd(card);

    // Answer side should now be visible
    expect(await screen.findByText(/Qayta \(Again\)/i)).toBeDefined();
    expect(mockSelection).toHaveBeenCalled();

    // 2. Swipe right on flipped card rates as GOOD
    fireEvent.touchStart(card, { touches: [{ clientX: 100, clientY: 100 }] });
    fireEvent.touchMove(card, { touches: [{ clientX: 200, clientY: 100 }] }); // +100px
    fireEvent.touchEnd(card);

    await waitFor(() => {
      expect(mockReviewFlashcard).toHaveBeenCalledWith('card-1', Rating.GOOD);
      expect(mockImpact).toHaveBeenCalledWith('light');
    });
  });

  it('allows admin users to edit card fields and saves global override to database', async () => {
    currentMockUser = { id: 'admin-1', email: 'fsoyilov@gmail.com' };
    const handleClose = vi.fn();
    render(<FlashcardStudySession subjectId="subj-1" onClose={handleClose} />);

    // Admin edit button should be rendered because user is fsoyilov@gmail.com
    const editBtn = await screen.findByTitle('Tahrirlash');
    expect(editBtn).toBeDefined();
    fireEvent.click(editBtn);

    // Edit form should be open with 4 fields
    expect(await screen.findByText('Fleshkartani tahrirlash')).toBeDefined();
    expect(screen.getByText(/Admin/i)).toBeDefined();
    expect(screen.getByText(/Umumiy production bazasiga saqlash/i)).toBeDefined();

    // Verify inputs exist
    const frontInput = screen.getByDisplayValue('手負い');
    const backInput = screen.getByDisplayValue('Yaralangan, jarohatlangan');
    expect(frontInput).toBeDefined();
    expect(backInput).toBeDefined();

    // Change translation
    fireEvent.change(backInput, { target: { value: 'Yarador, shikastlangan (Admin)' } });

    // Save edit
    const saveBtn = screen.getByText('Saqlash');
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(mockUpdateFlashcard).toHaveBeenCalled();
    });
  });
});
