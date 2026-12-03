import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Edit3,
  Globe,
  Keyboard,
  Layers,
  RotateCw,
  ShieldCheck,
  Trash2,
  Volume2,
} from 'lucide-react';
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  PrimaryAction,
  SegmentedControl,
} from '../ui';
import { StudySessionSummary } from './StudySessionSummary';
import { useStudyData } from '../../context/StudyPlannerContext';
import { useLanguage } from '../../context/LanguageContext';
import { useSafeT } from '../../hooks/useSafeT';
import { isUserAdmin } from '../../utils/admin';
import { Flashcard } from '../../types';
import { ActivityLoggingService } from '../../services/ActivityLoggingService';
import { GlobalFlashcardOverrideService } from '../../services/GlobalFlashcardOverrideService';
import {
  Rating,
  Grade,
  getPreviewIntervalLabels,
  calculateReview,
  getDailyStudyQueueBreakdown,
} from '../../utils/srs';
import { isFlashcardForLanguage } from '../../utils/subjectResolver';
import { getStudyFlashcards } from '../../utils/flashcardScope';
import { speakText } from '../../utils/audioTts';
import { toast } from '../../hooks/use-toast';
import { safeLocalStorage } from '../../utils/storage/safeLocalStorage';
import { useTelegramWebApp } from '../../hooks/useTelegramWebApp';
import { useFlashcardSwipe } from '../../hooks/useFlashcardSwipe';
import { FuriganaText } from '../jlpt/FuriganaText';

export function cleanCardFront(front?: string): string {
  if (!front) return '';
  const trimmed = front.trim();
  const knownFixes: Record<string, string> = {
    みず水: '水',
    たまご卵: '卵',
    にく肉: '肉',
    さかな魚: '魚',
    やさい野菜: '野菜',
    くだもの果物: '果物',
    おちゃお茶: 'お茶',
    こうちゃ紅茶: '紅茶',
    ぎゅうにゅう牛乳: '牛乳',
    えいが映画: '映画',
    てがみ手紙: '手紙',
    しゃしん写真: '写真',
    みせ店: '店',
    にわ庭: '庭',
    しゅくだい宿題: '宿題',
    なに何: '何',
    たべます食べます: '食べます',
    のみます飲みます: '飲みます',
    すいます吸います: '吸います',
    みます見ます: '見ます',
    ききます聞きます: '聞きます',
    よみます読みます: '読みます',
    かきます書きます: '書きます',
    かいます買います: '買います',
    とります撮ります: '撮ります',
    あいます会います: '会います',
    あさごはん朝ごはん: '朝ごはん',
    ひるごはん昼ごはん: '昼ごはん',
    ばんごはん晩ごはん: '晩ごはん',
    ときどき時々: '時々',
    動物どうぶつ: '動物',
    馬うま: '馬',
    牧ぼく場じょう: '牧場',
    乾杯かんぱい: '乾杯',
    建物たてもの: '建物',
    転勤てんきん: '転勤',
    日に本ほん: '日本',
    神こう戸べ病びょう院いん: '神戸病院',
    新しん大おお阪さか: '新大阪',
    富ふ士じ山さん: '富士山',
    大おお阪さか城じょう: '大阪城',
    金きん閣かく寺じ: '金閣寺',
    家や賃ちん: '家賃',
    和わ室しつ: '和室',
    押おし入いれ: '押し入れ',
    布ふ団とん: '布団',
    母ははの日ひ: '母の日',
    頑がん張ばります: '頑張ります',
    'どうぞお元げん気きで。': 'どうぞお元気で。',
    '一杯いっぱい飲のみましょう。': '一杯飲みましょう。',
  };
  return knownFixes[trimmed] || trimmed;
}

interface FlashcardStudySessionProps {
  subjectId?: string | null;
  onClose: () => void;
  onGoToDashboard?: () => void;
  cardLanguage?: 'ja' | 'en';
  onComplete?: () => void;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export const FlashcardStudySession: React.FC<FlashcardStudySessionProps> = ({
  subjectId,
  onClose,
  onGoToDashboard,
  cardLanguage,
  onComplete,
}) => {
  const { user, flashcards, subjects, reviewFlashcard, updateFlashcard, deleteFlashcard, loading } =
    useStudyData();
  const { language } = useLanguage();
  const t = useSafeT();
  const isJa = language === 'ja';
  const isAdmin = isUserAdmin(user);
  const { isTwa, haptics } = useTelegramWebApp();
  const typingInputId = useId();

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const isProcessingRef = useRef(false);
  const autoAudioTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sessionStartTimeRef = useRef<number>(Date.now());
  const sessionLoggedRef = useRef<boolean>(false);
  const planTaskCompletedRef = useRef<boolean>(false);

  // Restore background body scrolling when session unmounts
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, []);

  // Capture trigger focus on mount, focus inside dialog, and restore focus on unmount
  useEffect(() => {
    if (typeof document === 'undefined') return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const focusTimer = setTimeout(() => {
      if (dialogRef.current && !dialogRef.current.contains(document.activeElement)) {
        const firstFocusable = dialogRef.current.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
        (firstFocusable || dialogRef.current).focus();
      }
    }, 0);
    return () => {
      clearTimeout(focusTimer);
      previousFocusRef.current?.focus?.();
    };
  }, []);

  const renderPortal = (node: React.ReactNode) => {
    if (typeof document === 'undefined') return <>{node}</>;
    return createPortal(node, document.body);
  };

  // Telegram TWA keyboard viewport handler
  useEffect(() => {
    if (!isTwa) return;
    const vv = window.visualViewport;
    if (!vv) return;

    const handleResize = () => {
      const keyboardOffset = window.innerHeight - vv.height;
      document.documentElement.style.setProperty(
        '--twa-keyboard-offset',
        `${Math.max(0, keyboardOffset)}px`,
      );
    };

    vv.addEventListener('resize', handleResize);
    vv.addEventListener('scroll', handleResize);
    return () => {
      vv.removeEventListener('resize', handleResize);
      vv.removeEventListener('scroll', handleResize);
      document.documentElement.style.removeProperty('--twa-keyboard-offset');
    };
  }, [isTwa]);

  const [queue, setQueue] = useState<Flashcard[]>([]);
  const [queueBreakdown, setQueueBreakdown] = useState({ dueCount: 0, newCount: 0, totalCount: 0 });
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [saveErrorGrade, setSaveErrorGrade] = useState<Grade | null>(null);
  const [totalXpEarned, setTotalXpEarned] = useState(0);
  const [reviewedCount, setReviewedCount] = useState(0);
  const [accent, setAccent] = useState<'en-GB' | 'en-US' | 'ja-JP'>('en-US');
  const [isQueueInitialized, setIsQueueInitialized] = useState(false);
  const [isInvalidSubject, setIsInvalidSubject] = useState(false);
  const [autoAudio, setAutoAudio] = useState<boolean>(() => {
    return safeLocalStorage.getItem('study_planner_flashcard_auto_audio') === 'true';
  });

  const toggleAutoAudio = () => {
    setAutoAudio((prev) => {
      const next = !prev;
      safeLocalStorage.setItem('study_planner_flashcard_auto_audio', String(next));
      return next;
    });
  };

  const [studyMode, setStudyMode] = useState<'srs' | 'type'>('srs');
  const [typedAnswer, setTypedAnswer] = useState('');

  // Admin inline editing state
  const [isEditingCard, setIsEditingCard] = useState(false);
  const [deleteArmedFor, setDeleteArmedFor] = useState<string | null>(null);
  const [editFront, setEditFront] = useState('');
  const [editBack, setEditBack] = useState('');
  const [editPhonetic, setEditPhonetic] = useState('');
  const [editExample, setEditExample] = useState('');
  const [editGlobal, setEditGlobal] = useState(true);

  const [milestoneBonusXp, setMilestoneBonusXp] = useState(0);
  const [milestoneBadge, setMilestoneBadge] = useState<string | null>(null);

  const isGlobalScope = !subjectId || subjectId === 'all';
  const currentSubject = isGlobalScope ? undefined : subjects.find((s) => s.id === subjectId);

  // Log activity & complete personal plan task once per finished session
  useEffect(() => {
    if (isFinished && !sessionLoggedRef.current && reviewedCount > 0) {
      sessionLoggedRef.current = true;
      if (!planTaskCompletedRef.current) {
        planTaskCompletedRef.current = true;
        onComplete?.();
      }
      const durationMins = Math.max(
        1,
        Math.round((Date.now() - sessionStartTimeRef.current) / 60000),
      );
      const isBatchCompleted = queue.length > 0 && currentCardIndex >= queue.length - 1;
      const { milestoneXp, badge } = ActivityLoggingService.calculateFlashcardMilestoneXP(
        reviewedCount,
        isBatchCompleted,
      );

      if (milestoneXp > 0) {
        setMilestoneBonusXp(milestoneXp);
        if (badge) setMilestoneBadge(badge);
        setTotalXpEarned((prev) => prev + milestoneXp);
      }

      const subjectTitle =
        currentSubject?.name || (isJa ? 'フラッシュカード学習' : "Flashcard Mashg'uloti");

      ActivityLoggingService.logActivity({
        activityType: 'flashcards',
        activityTitle: `${subjectTitle} (${reviewedCount} ta so'z)`,
        durationMinutes: durationMins,
        itemsCount: reviewedCount,
        xpEarned: totalXpEarned + milestoneXp,
        metadata: {
          subjectId,
          reviewedCount,
          milestoneBonusXp: milestoneXp,
          badge,
        },
      });
    }
  }, [
    isFinished,
    onComplete,
    reviewedCount,
    queue.length,
    currentCardIndex,
    currentSubject,
    subjectId,
    totalXpEarned,
    isJa,
  ]);

  // Initialize queue once study data finishes loading
  useEffect(() => {
    if (loading || isQueueInitialized) return;

    if (!isGlobalScope && (!currentSubject || currentSubject.isArchived)) {
      setIsInvalidSubject(true);
      setQueue([]);
      setQueueBreakdown({ dueCount: 0, newCount: 0, totalCount: 0 });
      setIsQueueInitialized(true);
      return;
    }

    setIsInvalidSubject(false);
    const scopedCards = getStudyFlashcards(flashcards, subjects, subjectId || 'all');
    const availableCards = cardLanguage
      ? scopedCards.filter((card) => isFlashcardForLanguage(card, subjects, cardLanguage))
      : scopedCards;

    const breakdown = getDailyStudyQueueBreakdown(availableCards, {
      maxNewCards: 10,
      maxTotalCards: 30,
      deduplicateByFront: isGlobalScope,
    });

    setQueue(breakdown.queue);
    setQueueBreakdown({
      dueCount: breakdown.dueCount,
      newCount: breakdown.newCount,
      totalCount: breakdown.totalCount,
    });
    setIsQueueInitialized(true);
  }, [
    subjectId,
    isGlobalScope,
    currentSubject,
    flashcards,
    subjects,
    cardLanguage,
    isQueueInitialized,
    loading,
  ]);

  const currentCard = queue[currentCardIndex];

  const isJapanese = useMemo(() => {
    if (!currentCard && !currentSubject) return false;
    const frontText = currentCard?.front || '';
    const backText = currentCard?.back || '';
    const subjectTitle = currentSubject?.name || '';
    const subjectType = (currentSubject as any)?.type || '';
    const subjectCategory = (currentSubject as any)?.category || '';

    const hasJapaneseChars =
      /[\u3000-\u303f\u3040-\u309f\u30a0-\u30ff\uff00-\uffef\u4e00-\u9faf]/.test(
        frontText + backText + subjectTitle,
      );
    const isJlptMeta =
      subjectType.toLowerCase().includes('jlpt') ||
      subjectCategory.toLowerCase().includes('jlpt') ||
      subjectTitle.toLowerCase().includes('jlpt') ||
      subjectTitle.toLowerCase().includes('kanji') ||
      subjectTitle.toLowerCase().includes('yapon');

    return hasJapaneseChars || isJlptMeta;
  }, [currentCard, currentSubject]);

  const clearPendingAutoAudio = useCallback(() => {
    if (autoAudioTimerRef.current) {
      clearTimeout(autoAudioTimerRef.current);
      autoAudioTimerRef.current = null;
    }
  }, []);

  const handleSpeak = useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation();
      if (currentCard?.front) {
        speakText(cleanCardFront(currentCard.front), isJapanese ? 'ja-JP' : accent);
      }
    },
    [currentCard, isJapanese, accent],
  );

  useEffect(() => {
    clearPendingAutoAudio();
    if (autoAudio && currentCard?.front && !isFinished && !isEditingCard) {
      const frontToSpeak = cleanCardFront(currentCard.front);
      const langCode = isJapanese ? 'ja-JP' : accent;
      autoAudioTimerRef.current = setTimeout(() => {
        autoAudioTimerRef.current = null;
        speakText(frontToSpeak, langCode);
      }, 350);
    }
    return clearPendingAutoAudio;
  }, [
    currentCardIndex,
    currentCard?.id,
    currentCard?.front,
    autoAudio,
    isFinished,
    isEditingCard,
    isJapanese,
    accent,
    clearPendingAutoAudio,
  ]);

  const handleReview = useCallback(
    async (grade: Grade) => {
      if (!currentCard || isProcessingRef.current) return;

      clearPendingAutoAudio();
      isProcessingRef.current = true;
      setIsProcessing(true);
      setSaveErrorGrade(null);

      if (grade === Rating.AGAIN) {
        haptics.notification('warning');
      } else if (grade === Rating.HARD) {
        haptics.impact('medium');
      } else if (grade === Rating.GOOD) {
        haptics.impact('light');
      } else if (grade === Rating.EASY) {
        haptics.notification('success');
      }

      try {
        await reviewFlashcard(currentCard.id, grade);
        const xpGained =
          grade === Rating.EASY ? 15 : grade === Rating.GOOD ? 10 : grade === Rating.HARD ? 5 : 2;
        setTotalXpEarned((prev) => prev + xpGained);
        setReviewedCount((prev) => prev + 1);

        const shouldRequeue = grade === Rating.AGAIN || grade === Rating.HARD;
        if (shouldRequeue) {
          const reviewResult = calculateReview(
            grade,
            currentCard.interval || 0,
            currentCard.repetitions || 0,
            currentCard.easeFactor || 2.5,
          );
          const updatedCard: Flashcard = {
            ...currentCard,
            interval: reviewResult.interval,
            repetitions: reviewResult.repetitions,
            easeFactor: reviewResult.easeFactor,
            nextReviewDate: reviewResult.nextReviewDate,
          };
          setQueue((prev) => [...prev, updatedCard]);
          toast({
            title:
              grade === Rating.AGAIN
                ? t('flashcards.session.requeueAgainTitle')
                : t('flashcards.session.requeueHardTitle'),
            description:
              grade === Rating.AGAIN
                ? t('flashcards.session.requeueAgainDesc')
                : t('flashcards.session.requeueHardDesc'),
          });
        }

        if (currentCardIndex < queue.length - 1 || shouldRequeue) {
          setCurrentCardIndex((prev) => prev + 1);
          setIsFlipped(false);
          setTypedAnswer('');
          setIsEditingCard(false);
        } else {
          haptics.notification('success');
          setIsFinished(true);
        }
      } catch (error) {
        console.error('Error reviewing flashcard:', error);
        setSaveErrorGrade(grade);
        toast({
          variant: 'destructive',
          title: t('flashcards.session.saveErrorTitle'),
          description: t('flashcards.session.saveErrorDesc'),
        });
      } finally {
        isProcessingRef.current = false;
        setIsProcessing(false);
      }
    },
    [
      currentCard,
      clearPendingAutoAudio,
      reviewFlashcard,
      currentCardIndex,
      queue.length,
      haptics,
      t,
    ],
  );

  const handleToggleFlip = useCallback(() => {
    haptics.selection();
    setIsFlipped((prev) => !prev);
  }, [haptics]);

  const {
    isDragging,
    swipeDirection,
    swipeProgress,
    cardStyle,
    handlers: swipeHandlers,
  } = useFlashcardSwipe({
    isFlipped,
    onFlip: handleToggleFlip,
    onSwipeLeft: () => handleReview(Rating.AGAIN),
    onSwipeRight: () => handleReview(Rating.GOOD),
    disabled: isEditingCard || isFinished || isProcessing,
    onHapticThreshold: () => haptics.selection(),
  });

  const handleDeleteCard = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentCard) return;
    if (deleteArmedFor !== currentCard.id) {
      setDeleteArmedFor(currentCard.id);
      const armedId = currentCard.id;
      setTimeout(() => {
        setDeleteArmedFor((prev) => (prev === armedId ? null : prev));
      }, 3000);
      return;
    }
    setDeleteArmedFor(null);
    const cardToDeleteId = currentCard.id;
    setQueue((prev) => prev.filter((c) => c.id !== cardToDeleteId));
    if (currentCardIndex >= queue.length - 1) {
      setIsFinished(true);
    }
    setIsFlipped(false);
    await deleteFlashcard(cardToDeleteId);
    toast({ title: t('flashcards.session.cardDeleted') });
  };

  const handleStartEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentCard) return;
    setEditFront(currentCard.front || '');
    setEditBack(currentCard.back || '');
    setEditPhonetic((currentCard as any).phonetic || '');
    setEditExample((currentCard as any).example || '');
    setEditGlobal(isAdmin);
    setIsEditingCard(true);
  };

  const handleSaveEdit = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentCard || !editFront.trim() || !editBack.trim()) return;

    try {
      const cleanF = editFront.trim();
      const cleanB = editBack.trim();
      const cleanP = editPhonetic.trim();
      const cleanE = editExample.trim();

      if (currentCard.id) {
        await updateFlashcard(currentCard.id, {
          front: cleanF,
          back: cleanB,
        });
      }

      if (isAdmin && editGlobal) {
        const saved = await GlobalFlashcardOverrideService.saveGlobalOverride(
          {
            word: currentCard.front,
            front: cleanF,
            phonetic: cleanP,
            back: cleanB,
            example: cleanE,
            deck_id: (currentCard as any).deckId || currentSubject?.id || null,
          },
          user?.email || 'admin',
        );
        if (saved) {
          toast({
            title: 'Global Baza va JSON Yangilandi',
            description:
              'Fleshkarta barcha foydalanuvchilar, baza va fayllarda muvaffaqiyatli saqlandi!',
          });
        } else {
          toast({
            variant: 'destructive',
            title: 'Ogohlantirish',
            description:
              "O'zgarish mahalliy keshga saqlandi, ammo serverga ulanishda xatolik bo'ldi.",
          });
        }
      } else {
        toast({ title: t('flashcards.session.cardUpdated') });
      }

      setQueue((prev) =>
        prev.map((c) =>
          c.id === currentCard.id || c.front === currentCard.front
            ? { ...c, front: cleanF, back: cleanB, phonetic: cleanP, example: cleanE }
            : c,
        ),
      );
      setIsEditingCard(false);
    } catch {
      toast({
        variant: 'destructive',
        title: t('common.error'),
        description: t('flashcards.session.saveCardError'),
      });
    }
  };

  // Dialog keyboard management: Escape to close, Tab trap, and card shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (isEditingCard) {
          setIsEditingCard(false);
        } else {
          clearPendingAutoAudio();
          onClose();
        }
        return;
      }

      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
        ).filter((el) => !el.hasAttribute('hidden') && !el.closest('[aria-hidden="true"]'));
        if (focusables.length > 0) {
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
        return;
      }

      if (isEditingCard || isFinished || isProcessingRef.current) return;

      const target = e.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      ) {
        return;
      }

      if (e.code === 'Space') {
        if (target instanceof HTMLButtonElement) return;
        e.preventDefault();
        handleToggleFlip();
      } else if (isFlipped) {
        if (e.key === '1') handleReview(Rating.AGAIN);
        if (e.key === '2') handleReview(Rating.HARD);
        if (e.key === '3') handleReview(Rating.GOOD);
        if (e.key === '4') handleReview(Rating.EASY);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isEditingCard,
    isFinished,
    isFlipped,
    handleReview,
    handleToggleFlip,
    clearPendingAutoAudio,
    onClose,
  ]);

  const handleModeChange = (nextMode: 'srs' | 'type') => {
    setStudyMode(nextMode);
    setTypedAnswer('');
  };

  const handleTypeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedAnswer.trim() || !currentCard) return;
    haptics.selection();
    setIsFlipped(true);
  };

  const handleStudyAgain = () => {
    sessionStartTimeRef.current = Date.now();
    sessionLoggedRef.current = false;
    setMilestoneBonusXp(0);
    setMilestoneBadge(null);
    setCurrentCardIndex(0);
    setIsFlipped(false);
    setTypedAnswer('');
    setSaveErrorGrade(null);
    setIsFinished(false);
    setReviewedCount(0);
    setTotalXpEarned(0);
    setIsQueueInitialized(false);
  };

  const previewIntervals = useMemo(() => {
    return getPreviewIntervalLabels(
      currentCard?.interval || 0,
      currentCard?.repetitions || 0,
      currentCard?.easeFactor || 2.5,
      isJa,
    );
  }, [currentCard, isJa]);

  const deckTitle = currentSubject
    ? currentSubject.name.replace(/\s*\(\d+\s*ta\s*card\)/gi, '')
    : t('flashcards.session.allDecksTitle');

  const dialogShell = (content: React.ReactNode) =>
    renderPortal(
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="study-session-title"
        tabIndex={-1}
        className="fixed inset-0 z-[100] flex flex-col overflow-y-auto bg-background/95 p-3 pb-[max(1.5rem,env(safe-area-inset-bottom,20px))] pt-[max(1rem,env(safe-area-inset-top,16px))] backdrop-blur-xl focus:outline-none sm:p-6"
      >
        {content}
      </div>,
    );

  if (!isQueueInitialized) {
    return dialogShell(
      <div className="my-auto flex flex-col items-center justify-center">
        <h2 id="study-session-title" className="sr-only">
          {deckTitle}
        </h2>
        <LoadingState label={t('flashcards.session.preparing')} />
      </div>,
    );
  }

  if (queue.length === 0) {
    return dialogShell(
      <div className="mx-auto my-auto w-full max-w-md">
        <h2 id="study-session-title" className="sr-only">
          {deckTitle}
        </h2>
        <EmptyState
          icon={<Layers className="h-6 w-6" />}
          title={
            isInvalidSubject ? t('flashcards.empty.invalidTitle') : t('flashcards.empty.title')
          }
          description={
            isInvalidSubject
              ? t('flashcards.empty.invalidDescription')
              : currentSubject
                ? t('flashcards.empty.deckDescription', { name: currentSubject.name })
                : t('flashcards.empty.allDescription')
          }
          action={
            <PrimaryAction onClick={onClose} fullWidthOnMobile>
              {t('flashcards.session.backToDecks')}
            </PrimaryAction>
          }
        />
      </div>,
    );
  }

  if (isFinished) {
    return dialogShell(
      <div className="mx-auto my-auto flex w-full justify-center">
        <StudySessionSummary
          reviewedCount={reviewedCount}
          totalXpEarned={totalXpEarned}
          milestoneBonusXp={milestoneBonusXp}
          milestoneBadge={milestoneBadge}
          onStudyAgain={handleStudyAgain}
          onClose={onClose}
          onGoToDashboard={onGoToDashboard}
        />
      </div>,
    );
  }

  const progressPercentage = Math.round(((currentCardIndex + 1) / queue.length) * 100);

  return dialogShell(
    <>
      {/* Accessible Top Header */}
      <header className="mx-auto mb-ds-4 flex w-full max-w-3xl flex-wrap items-center justify-between gap-ds-2 sm:mb-ds-6">
        <div className="flex min-w-0 items-center gap-ds-2">
          <button
            type="button"
            onClick={() => {
              clearPendingAutoAudio();
              onClose();
            }}
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-md px-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={t('flashcards.session.backToDecks')}
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">{t('flashcards.session.backToDecks')}</span>
          </button>
          <div className="min-w-0">
            <h2 id="study-session-title" className="truncate text-sm font-semibold text-foreground">
              {deckTitle}
            </h2>
            <p className="ds-caption hidden truncate sm:block">
              {t('flashcards.session.queueStats', {
                due: queueBreakdown.dueCount,
                new: queueBreakdown.newCount,
                total: queueBreakdown.totalCount,
              })}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-ds-2">
          {!isJapanese && (
            <select
              aria-label="Audio accent"
              value={accent}
              onChange={(e) => setAccent(e.target.value as 'en-US' | 'en-GB' | 'ja-JP')}
              className="min-h-11 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="en-US">US</option>
              <option value="en-GB">UK</option>
            </select>
          )}

          <button
            type="button"
            onClick={toggleAutoAudio}
            aria-pressed={autoAudio}
            aria-label={
              autoAudio ? t('flashcards.session.audioAutoOn') : t('flashcards.session.audioAutoOff')
            }
            title={
              autoAudio ? t('flashcards.session.audioAutoOn') : t('flashcards.session.audioAutoOff')
            }
            className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              autoAudio
                ? 'border-primary/35 bg-primary/10 text-primary'
                : 'border-border bg-surface text-muted-foreground hover:text-foreground'
            }`}
          >
            <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden md:inline">
              {autoAudio
                ? t('flashcards.session.audioLabelOn')
                : t('flashcards.session.audioLabelOff')}
            </span>
          </button>

          <SegmentedControl<'srs' | 'type'>
            ariaLabel={t('flashcards.session.modeLabel')}
            value={studyMode}
            onChange={handleModeChange}
            tone="primary"
            options={[
              { value: 'srs', label: t('flashcards.session.modeSrs') },
              { value: 'type', label: t('flashcards.session.modeType') },
            ]}
          />
        </div>
      </header>

      {/* Progress Row */}
      <div className="mx-auto mb-ds-4 w-full max-w-2xl space-y-1">
        <div className="flex items-center justify-between text-xs font-medium tabular-nums text-muted-foreground">
          <span>
            {currentCardIndex + 1} / {queue.length}
          </span>
          <span>{progressPercentage}%</span>
        </div>
        <div
          role="progressbar"
          aria-label={t('flashcards.session.progressLabel')}
          aria-valuenow={currentCardIndex + 1}
          aria-valuemin={1}
          aria-valuemax={queue.length}
          className="h-2 w-full overflow-hidden rounded-full bg-surface-elevated"
        >
          <div
            className="h-full rounded-full bg-primary transition-all duration-300 motion-reduce:transition-none"
            style={{ width: `${progressPercentage}%` }}
          />
        </div>
      </div>

      {/* Screen-reader flip status announcement */}
      <p className="sr-only" aria-live="polite">
        {isFlipped
          ? t('flashcards.session.flippedAnnouncement')
          : t('flashcards.session.frontAnnouncement')}
      </p>

      {/* Main Flashcard Stage */}
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center py-2">
        {saveErrorGrade !== null && (
          <ErrorState
            compact
            title={t('flashcards.session.saveErrorTitle')}
            description={t('flashcards.session.saveErrorDesc')}
            onRetry={() => void handleReview(saveErrorGrade)}
            className="mb-ds-4 w-full"
          />
        )}

        {isEditingCard ? (
          <div className="relative flex min-h-[360px] w-full flex-col justify-between rounded-lg border border-border bg-surface p-ds-6 shadow-md">
            <div className="space-y-ds-4 text-left">
              <div className="flex items-center justify-between border-b border-border-subtle pb-ds-2">
                <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Edit3 size={16} className="text-warning" aria-hidden="true" />
                  {t('flashcards.session.editCard')}
                </span>
                {isAdmin && (
                  <span className="flex items-center gap-1 rounded-sm bg-warning/10 px-2.5 py-0.5 text-xs font-semibold text-warning">
                    <ShieldCheck size={13} aria-hidden="true" /> Admin
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                    {isJa ? '単語・漢字 (Front)' : "So'z / Yaponcha (Front)"}
                  </label>
                  <input
                    type="text"
                    value={editFront}
                    onChange={(e) => setEditFront(e.target.value)}
                    className="min-h-11 w-full rounded-md border border-border bg-surface-elevated px-3 py-2 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                    {isJa ? '読み・ふりがな (Phonetic)' : "O'qilishi / Furigana (Phonetic)"}
                  </label>
                  <input
                    type="text"
                    value={editPhonetic}
                    onChange={(e) => setEditPhonetic(e.target.value)}
                    placeholder="Masalan: わたし - watashi"
                    className="min-h-11 w-full rounded-md border border-border bg-surface-elevated px-3 py-2 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                  {isJa ? '意味・翻訳 (Back)' : "O'zbekcha tarjimasi / Ma'nosi (Back)"}
                </label>
                <textarea
                  value={editBack}
                  onChange={(e) => setEditBack(e.target.value)}
                  rows={2}
                  className="w-full rounded-md border border-border bg-surface-elevated px-3 py-2 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                  {isJa
                    ? '例文・文法構造 (Structure & Example)'
                    : 'Struktura / Misol jumlasi (Example)'}
                </label>
                <textarea
                  value={editExample}
                  onChange={(e) => setEditExample(e.target.value)}
                  rows={2}
                  placeholder="Misol jumlasi yoki grammatik izoh..."
                  className="w-full rounded-md border border-border bg-surface-elevated px-3 py-2 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>

              {isAdmin && (
                <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-primary/25 bg-primary/5 p-2.5">
                  <input
                    type="checkbox"
                    checked={editGlobal}
                    onChange={(e) => setEditGlobal(e.target.checked)}
                    className="h-4 w-4 rounded-sm border-primary text-primary focus:ring-primary"
                  />
                  <div className="text-xs">
                    <span className="flex items-center gap-1 font-semibold text-primary">
                      <Globe size={14} aria-hidden="true" /> Umumiy production bazasiga saqlash
                    </span>
                    <span className="text-muted-foreground">
                      O'zgarish barcha foydalanuvchilar va darsliklar uchun to'liq amal qiladi.
                    </span>
                  </div>
                </label>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  onClick={() => setIsEditingCard(false)}
                  variant="secondary"
                  className="min-h-11 rounded-md text-xs font-semibold"
                >
                  {t('common.cancel')}
                </Button>
                <Button
                  type="button"
                  onClick={handleSaveEdit}
                  className="min-h-11 rounded-md text-xs font-semibold"
                >
                  {t('common.save')}
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div
            data-testid="study-card"
            style={cardStyle}
            {...swipeHandlers}
            className="perspective-1000 relative min-h-[280px] w-full cursor-pointer select-none sm:min-h-[340px]"
          >
            {isDragging && swipeDirection === 'left' && (
              <div
                className="pointer-events-none absolute right-3 top-3 z-40 flex items-center gap-1.5 rounded-md border border-danger bg-danger/15 px-3 py-1.5 text-xs font-semibold text-danger"
                style={{ opacity: Math.max(0.4, swipeProgress) }}
              >
                <span>{t('flashcards.session.swipeAgain')}</span>
              </div>
            )}
            {isDragging && swipeDirection === 'right' && (
              <div
                className="pointer-events-none absolute left-3 top-3 z-40 flex items-center gap-1.5 rounded-md border border-primary bg-primary/15 px-3 py-1.5 text-xs font-semibold text-primary"
                style={{ opacity: Math.max(0.4, swipeProgress) }}
              >
                <span>{t('flashcards.session.swipeGood')}</span>
              </div>
            )}

            <div
              className={`transform-style-3d relative h-full min-h-[280px] w-full transition-transform duration-500 motion-reduce:transition-none sm:min-h-[340px] ${
                isFlipped ? 'rotate-y-180' : ''
              }`}
            >
              {/* Front Side */}
              <div className="backface-hidden absolute inset-0 flex flex-col justify-between rounded-lg border border-border bg-surface p-ds-4 shadow-sm sm:p-ds-8">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate rounded-full bg-surface-elevated px-3 py-1 text-xs font-semibold text-primary">
                    {currentSubject ? deckTitle : t('flashcards.session.frontBadge')}
                  </span>

                  <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={handleSpeak}
                      className="flex min-h-11 min-w-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      title={t('flashcards.session.speakFront')}
                      aria-label={t('flashcards.session.speakFront')}
                    >
                      <Volume2 className="h-5 w-5" aria-hidden="true" />
                    </button>

                    {isAdmin && (
                      <>
                        <button
                          type="button"
                          onClick={handleStartEdit}
                          className="flex min-h-11 min-w-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-warning/10 hover:text-warning focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          title={isJa ? '編集' : 'Tahrirlash'}
                          aria-label={isJa ? '編集' : 'Tahrirlash'}
                        >
                          <Edit3 className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={handleDeleteCard}
                          aria-label={
                            deleteArmedFor === currentCard?.id
                              ? t('flashcards.session.deleteConfirm')
                              : t('flashcards.session.deleteCard')
                          }
                          className={`flex min-h-11 items-center justify-center gap-1 rounded-md px-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                            deleteArmedFor === currentCard?.id
                              ? 'min-w-11 bg-danger text-danger-foreground'
                              : 'min-w-11 text-muted-foreground hover:bg-danger/10 hover:text-danger'
                          }`}
                        >
                          {deleteArmedFor === currentCard?.id ? (
                            <span>{t('flashcards.session.deleteConfirm')}</span>
                          ) : (
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          )}
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="my-auto py-4 text-center">
                  <h3 className="break-words text-2xl font-bold leading-tight tracking-tight text-foreground sm:text-4xl">
                    <FuriganaText text={cleanCardFront(currentCard?.front)} />
                  </h3>
                  <p className="ds-caption flex items-center justify-center gap-1.5 pt-4">
                    <Keyboard size={14} className="hidden sm:inline" aria-hidden="true" />
                    <span>{t('flashcards.session.flipHint')}</span>
                  </p>
                </div>

                <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                  <span>
                    {t('flashcards.session.repetitions', { count: currentCard?.repetitions || 0 })}
                  </span>
                  <span>
                    {t('flashcards.session.intervalDays', { count: currentCard?.interval || 0 })}
                  </span>
                </div>
              </div>

              {/* Back Side */}
              <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between rounded-lg border border-primary/40 bg-surface p-ds-4 shadow-sm sm:p-ds-8">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-success/10 px-3 py-1 text-xs font-semibold text-success">
                    {t('flashcards.session.answerBadge')}
                  </span>
                  <div onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={handleSpeak}
                      className="flex min-h-11 min-w-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      title={t('flashcards.session.speakFront')}
                      aria-label={t('flashcards.session.speakFront')}
                    >
                      <Volume2 className="h-5 w-5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="my-auto space-y-ds-3 overflow-y-auto py-2 text-center">
                  {studyMode === 'type' && typedAnswer.trim() && (
                    <div className="mx-auto max-w-md rounded-md border border-border-subtle bg-surface-elevated px-3 py-2 text-left text-xs">
                      <span className="font-semibold text-muted-foreground">
                        {t('flashcards.session.yourAnswer')}:{' '}
                      </span>
                      <span className="font-medium text-foreground">{typedAnswer.trim()}</span>
                    </div>
                  )}

                  <p className="break-words text-lg font-bold leading-relaxed text-primary sm:text-2xl">
                    {currentCard?.back}
                  </p>

                  {currentCard?.phonetic ? (
                    <p className="ds-body break-words font-medium">{currentCard.phonetic}</p>
                  ) : (
                    <p className="ds-caption break-words">{cleanCardFront(currentCard?.front)}</p>
                  )}

                  {currentCard?.example && (
                    <div className="mx-auto max-w-lg rounded-md border border-border-subtle bg-surface-elevated p-3 text-left">
                      <div className="mb-1 text-xs font-semibold text-primary">
                        {t('flashcards.session.exampleLabel')}
                      </div>
                      <div className="whitespace-pre-line text-xs font-medium leading-relaxed text-foreground sm:text-sm">
                        <FuriganaText text={currentCard.example} />
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                  <span className="hidden sm:inline">{t('flashcards.session.sm2Label')}</span>
                  <span className="font-semibold text-primary sm:hidden">
                    {t('flashcards.session.swipeHint')}
                  </span>
                  <span>
                    {t('flashcards.session.easeLabel', {
                      value: (currentCard?.easeFactor || 2.5).toFixed(2),
                    })}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Explicit accessible flip button */}
        {!isEditingCard && (
          <div className="mt-ds-3 flex w-full justify-center">
            <Button
              type="button"
              variant="outline"
              onClick={handleToggleFlip}
              aria-pressed={isFlipped}
              className="min-h-11 w-full rounded-md sm:w-auto sm:min-w-[14rem]"
            >
              <RotateCw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {isFlipped
                  ? t('flashcards.session.hideAnswer')
                  : t('flashcards.session.showAnswer')}
              </span>
            </Button>
          </div>
        )}

        {/* Typing Mode Input Form */}
        {studyMode === 'type' && !isFlipped && !isEditingCard && (
          <form onSubmit={handleTypeSubmit} className="mt-ds-3 flex w-full gap-ds-2">
            <label htmlFor={typingInputId} className="sr-only">
              {t('flashcards.session.typingLabel')}
            </label>
            <input
              id={typingInputId}
              type="text"
              placeholder={t('flashcards.session.typingPlaceholder')}
              value={typedAnswer}
              onChange={(e) => setTypedAnswer(e.target.value)}
              className="min-h-11 min-w-0 flex-1 rounded-md border border-input bg-surface px-3.5 py-2 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
            />
            <Button
              type="submit"
              disabled={!typedAnswer.trim()}
              className="min-h-11 shrink-0 rounded-md px-5 text-sm font-semibold"
            >
              {t('flashcards.session.typingSubmit')}
            </Button>
          </form>
        )}

        {/* SRS Grading Buttons (Again / Hard / Good / Easy) */}
        {isFlipped && !isEditingCard && (
          <div
            className="mt-ds-4 grid w-full grid-cols-2 gap-ds-3 md:grid-cols-4"
            style={{
              paddingBottom: 'var(--keyboard-offset, var(--twa-keyboard-offset, 0px))',
            }}
          >
            <button
              type="button"
              onClick={() => void handleReview(Rating.AGAIN)}
              disabled={isProcessing}
              className="min-h-12 cursor-pointer touch-manipulation select-none rounded-md border border-danger/30 bg-danger/10 p-3 text-center font-semibold text-danger transition-colors hover:bg-danger/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
            >
              <span className="block text-sm leading-tight">{t('flashcards.rating.again')}</span>
              <span className="mt-1 block text-xs font-medium opacity-85">
                <span className="sm:hidden">{previewIntervals[Rating.AGAIN]}</span>
                <span className="hidden sm:inline">{previewIntervals[Rating.AGAIN]} (1)</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => void handleReview(Rating.HARD)}
              disabled={isProcessing}
              className="min-h-12 cursor-pointer touch-manipulation select-none rounded-md border border-warning/30 bg-warning/10 p-3 text-center font-semibold text-warning transition-colors hover:bg-warning/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
            >
              <span className="block text-sm leading-tight">{t('flashcards.rating.hard')}</span>
              <span className="mt-1 block text-xs font-medium opacity-85">
                <span className="sm:hidden">{previewIntervals[Rating.HARD]}</span>
                <span className="hidden sm:inline">{previewIntervals[Rating.HARD]} (2)</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => void handleReview(Rating.GOOD)}
              disabled={isProcessing}
              className="min-h-12 cursor-pointer touch-manipulation select-none rounded-md border border-primary/30 bg-primary/10 p-3 text-center font-semibold text-primary transition-colors hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
            >
              <span className="block text-sm leading-tight">{t('flashcards.rating.good')}</span>
              <span className="mt-1 block text-xs font-medium opacity-85">
                <span className="sm:hidden">{previewIntervals[Rating.GOOD]}</span>
                <span className="hidden sm:inline">{previewIntervals[Rating.GOOD]} (3)</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => void handleReview(Rating.EASY)}
              disabled={isProcessing}
              className="min-h-12 cursor-pointer touch-manipulation select-none rounded-md border border-success/30 bg-success/10 p-3 text-center font-semibold text-success transition-colors hover:bg-success/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
            >
              <span className="block text-sm leading-tight">{t('flashcards.rating.easy')}</span>
              <span className="mt-1 block text-xs font-medium opacity-85">
                <span className="sm:hidden">{previewIntervals[Rating.EASY]}</span>
                <span className="hidden sm:inline">{previewIntervals[Rating.EASY]} (4)</span>
              </span>
            </button>
          </div>
        )}
      </div>
    </>,
  );
};
