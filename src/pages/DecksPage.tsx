import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Sparkles } from 'lucide-react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import AIGeneratorModal from '../components/AIGeneratorModal';
import { AiDocumentFlashcardModal } from '../components/decks/AiDocumentFlashcardModal';
import { AdminAlbumCreatorModal } from '../components/decks/AdminAlbumCreatorModal';
import { AdminFlashcardManager } from '../components/decks/AdminFlashcardManager';
import { AdminPresetAuditorModal } from '../components/decks/AdminPresetAuditorModal';
import { DeckManagementPanel } from '../components/decks/DeckManagementPanel';
import { ExtractVocabModal } from '../components/decks/ExtractVocabModal';
import { FlashcardStudySession } from '../components/decks/FlashcardStudySession';
import ImportModal from '../components/decks/ImportModal';
import { LevelFolderExplorerModal } from '../components/decks/LevelFolderExplorerModal';
import { PresetDeckCard } from '../components/decks/PresetDeckCard';
import { ReviewSummary } from '../components/decks/ReviewSummary';
import { REVIEW_TABS_ID_PREFIX, ReviewTab, ReviewTabs } from '../components/decks/ReviewTabs';
import { SpacedRepetitionSchedule } from '../components/decks/SpacedRepetitionSchedule';
import { StandaloneDeckCard, StandaloneDeckGroup } from '../components/decks/StandaloneDeckCard';
import { UserDeckList } from '../components/decks/UserDeckList';
import SubjectForm from '../components/subjects/SubjectForm';
import { Button, LoadingState, PageHeader, SectionHeader, TabPanel } from '../components/ui';
import { useSafeT } from '../hooks/useSafeT';
import { useStudyData } from '../context/StudyPlannerContext';
import { PRESET_DECKS, PresetDeck, PresetSubDeck } from '../data/presetDecks';
import { useFlashcardImport } from '../hooks/useFlashcardImport';
import { useSEO } from '../hooks/useSEO';
import { toast } from '../hooks/use-toast';
import { ErrorNotificationService } from '../services/ErrorNotificationService';
import { exportImportService } from '../services/ExportImportService';
import { PersonalLearningPlanService } from '../services/PersonalLearningPlanService';
import { DeckPart, PresetDeckService } from '../services/PresetDeckService';
import { isUserAdmin } from '../utils/admin';
import { getStudyFlashcards } from '../utils/flashcardScope';
import { lazyWithRetry } from '../utils/lazyRetry';
import { getDailyStudyQueueBreakdown, isDue } from '../utils/srs';
import { isFlashcardForLanguage } from '../utils/subjectResolver';

const MistakeNotebook = lazyWithRetry(() =>
  import('../components/jlpt/JlptMistakeNotebook').then((m) => ({
    default: m.JlptMistakeNotebook,
  })),
);

const DECK_GRID_CLASS =
  'grid grid-cols-1 gap-x-10 gap-y-2 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 3xl:grid-cols-5';

const DecksPage: React.FC = () => {
  useSEO({
    title: "Anki SM-2 Fleshkartalar va Minna no Nihongo Lug'ati",
    description:
      "Spaced repetition (SM-2) asosidagi aqlli yapon tili fleshkartalari. Minna no Nihongo 1–50 lug'ati, JLPT N5–N1 so'zlari va shaxsiy kartochkalar to'plami.",
    canonical: '/flashcards',
    keywords:
      "yapon tili fleshkartalar, Anki SM-2 yaponcha, Minna no Nihongo lug'at, JLPT N5 N4 so'z boyligi, yapon tili so'z yodlash, kaiwa.live",
  });

  const {
    user,
    subjects,
    flashcards,
    loading: studyLoading,
    importFlashcards,
    addSubject,
    updateSubject,
    deleteSubject,
    addFlashcardsBatch,
  } = useStudyData();
  const t = useSafeT();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();

  const requestedCardLanguage = searchParams.get('cardLang');
  const cardLanguage =
    requestedCardLanguage === 'ja' || requestedCardLanguage === 'en'
      ? requestedCardLanguage
      : undefined;
  const activeStudySubjectId = searchParams.get('study');

  const startStudy = useCallback(
    (subjectId: string) => {
      if (subjectId !== 'all') {
        const target = subjects.find((s) => s.id === subjectId);
        if (!target || target.isArchived) return;
      }
      const next = new URLSearchParams(searchParams);
      next.set('study', subjectId);
      setSearchParams(next);
    },
    [searchParams, setSearchParams, subjects],
  );

  const closeStudy = useCallback(() => {
    const next = new URLSearchParams(searchParams);
    next.delete('study');
    setSearchParams(next);
  }, [searchParams, setSearchParams]);

  const completePlanTask = useCallback(() => {
    const task = (
      location.state as { personalPlanTask?: { planId: string; taskId: string } } | null
    )?.personalPlanTask;
    const complete = async () => {
      const userId = user?.id || 'guest';
      if (task?.planId && task.taskId) {
        await PersonalLearningPlanService.completePlanTask(userId, task.planId, task.taskId);
        return;
      }
      const goal = PersonalLearningPlanService.getActiveGoal(userId);
      if (!goal) return;
      const plan = PersonalLearningPlanService.getLatestWeeklyPlan(userId, goal.id);
      const dayName = [
        'sunday',
        'monday',
        'tuesday',
        'wednesday',
        'thursday',
        'friday',
        'saturday',
      ][new Date().getDay()];
      const reviewTask = plan?.days
        .find((day) => day.day.toLowerCase() === dayName)
        ?.tasks.find(
          (item) => (item.type === 'srs' || item.sourceType === 'srs') && !item.completed,
        );
      if (plan && reviewTask) {
        await PersonalLearningPlanService.completePlanTask(userId, plan.id, reviewTask.id);
      }
    };
    void complete().catch((error) =>
      console.error('Could not complete linked review task:', error),
    );
  }, [location.state, user?.id]);

  const tabQueryParam = searchParams.get('tab');
  const activeTab: ReviewTab =
    tabQueryParam === 'srs' || tabQueryParam === 'library' || tabQueryParam === 'mistakes'
      ? tabQueryParam
      : 'my';

  const setActiveTab = useCallback(
    (tab: ReviewTab) => {
      const params = new URLSearchParams(searchParams);
      params.set('tab', tab);
      setSearchParams(params);
    },
    [searchParams, setSearchParams],
  );

  const [subTab, setSubTab] = useState<'active' | 'archived'>('active');
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>([]);
  const [aiSubjectId, setAiSubjectId] = useState<string | null>(null);
  const [isImportModalOpen, setImportModalOpen] = useState(false);
  const [isExtractModalOpen, setIsExtractModalOpen] = useState(false);
  const [isDocGeneratorOpen, setIsDocGeneratorOpen] = useState(false);
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [isAlbumCreatorOpen, setIsAlbumCreatorOpen] = useState(false);
  const [isAddSubjectOpen, setIsAddSubjectOpen] = useState(false);
  const [auditingDeck, setAuditingDeck] = useState<PresetDeck | null>(null);
  const [explorerDeck, setExplorerDeck] = useState<PresetDeck | null>(null);
  const [explorerParts, setExplorerParts] = useState<DeckPart[]>([]);
  const [importedDeckTitle, setImportedDeckTitle] = useState<string | null>(null);
  const [isImportingPreset, setIsImportingPreset] = useState(false);
  const [presetImportProgress, setPresetImportProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [standaloneAlbums, setStandaloneAlbums] = useState<PresetSubDeck[]>([]);

  const isAdmin = isUserAdmin(user);
  const activeSubjects = useMemo(() => subjects.filter((s) => !s.isArchived), [subjects]);
  const archivedSubjects = useMemo(() => subjects.filter((s) => !!s.isArchived), [subjects]);
  const currentList = subTab === 'active' ? activeSubjects : archivedSubjects;

  const studyCards = useMemo(() => {
    const base = getStudyFlashcards(flashcards, subjects);
    return cardLanguage
      ? base.filter((card) => isFlashcardForLanguage(card, subjects, cardLanguage))
      : base;
  }, [flashcards, subjects, cardLanguage]);

  const totalDue = useMemo(() => {
    const now = new Date();
    return studyCards.filter((card) => isDue(card, now)).length;
  }, [studyCards]);

  const queueBreakdown = useMemo(
    () =>
      getDailyStudyQueueBreakdown(studyCards, {
        maxNewCards: 10,
        maxTotalCards: 30,
        deduplicateByFront: true,
      }),
    [studyCards],
  );

  const { handleImport, downloadTemplate, isImporting } = useFlashcardImport(importFlashcards);

  const onImport = async (subjectId: string, file: File) => {
    if (!isAdmin) return;
    await handleImport(subjectId, file);
    setImportModalOpen(false);
  };

  const handleExportAnki = async () => {
    if (!isAdmin) return;
    if (!user) {
      toast({
        variant: 'destructive',
        title: 'Tizimga kiring',
        description: 'Eksport qilish uchun profilingizga kiring.',
      });
      return;
    }
    try {
      await exportImportService.exportFlashcardsToAnki(user.id, activeStudySubjectId || undefined);
      toast({
        title: 'Anki eksport qilindi',
        description: "Anki SRS (.txt) kartalar to'plami muvaffaqiyatli yuklandi.",
      });
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Xatolik',
        description: err instanceof Error ? err.message : 'Eksportda xatolik yuz berdi.',
      });
    }
  };

  const getCleanTitle = (title: string) => {
    return title
      .replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}]/gu, '')
      .replace(/\s*\(\d+\s*Kartochka\)/i, '')
      .replace(/\s*\([^)]*\)/gi, '')
      .trim();
  };

  const findMatchingSubject = (preset: PresetDeck) => {
    const cleanTitle = getCleanTitle(preset.title).toLowerCase();
    return subjects.find((s) => {
      const cleanSubName = getCleanTitle(s.name).toLowerCase();
      return (
        cleanSubName === cleanTitle ||
        s.name.toLowerCase().trim() === preset.title.toLowerCase().trim()
      );
    });
  };

  const findPresetForSubject = (subject: (typeof subjects)[number]) => {
    const cleanSubName = subject.name.toLowerCase().trim();
    return PRESET_DECKS.find((p) => {
      const cleanTitle = getCleanTitle(p.title).toLowerCase();
      return (
        cleanSubName === p.title.toLowerCase().trim() ||
        cleanSubName.includes(cleanTitle) ||
        cleanTitle.includes(cleanSubName)
      );
    });
  };

  const handleImportPresetDeck = async (preset: PresetDeck) => {
    setIsImportingPreset(true);
    try {
      const cleanTitle = getCleanTitle(preset.title);
      const subject = findMatchingSubject(preset);
      let targetSubjectId = subject?.id;

      if (!targetSubjectId) {
        const newSub = await addSubject({
          name: cleanTitle || preset.title,
          color: '#6366f1',
          icon: preset.icon,
          isArchived: false,
        });
        targetSubjectId = newSub?.id;
      }

      if (targetSubjectId) {
        const loadedCards = await preset.loadCards();
        if (loadedCards && loadedCards.length > 0) {
          const existingFronts = new Set(
            flashcards
              .filter((c) => c.subjectId === targetSubjectId)
              .map((c) => c.front.trim().toLowerCase()),
          );
          const newCards = loadedCards.filter(
            (c) => !existingFronts.has(c.front.trim().toLowerCase()),
          );
          const skippedCount = loadedCards.length - newCards.length;

          if (newCards.length > 0) {
            const batchCards = newCards.map((c) => ({
              subjectId: targetSubjectId!,
              front: c.front,
              back: `${c.back} ${c.phonetic ? `(${c.phonetic})` : ''} ${c.example ? `\nExample: "${c.example}"` : ''}`.trim(),
              interval: 1,
              repetitions: 0,
              easeFactor: 2.5,
              dueDate: new Date().toISOString().split('T')[0],
              nextReviewDate: new Date().toISOString(),
              isArchived: false,
            }));

            const chunkSize = 100;
            setPresetImportProgress({ done: 0, total: batchCards.length });
            for (let i = 0; i < batchCards.length; i += chunkSize) {
              const chunk = batchCards.slice(i, i + chunkSize);
              await addFlashcardsBatch(chunk);
              setPresetImportProgress({
                done: Math.min(i + chunkSize, batchCards.length),
                total: batchCards.length,
              });
            }
            setImportedDeckTitle(
              `${cleanTitle || preset.title} (${newCards.length} ta yangi kartochka qo'shildi${skippedCount > 0 ? `, ${skippedCount} ta mavjud kartochka takrorlanmasligi uchun o'tkazib yuborildi` : ''})`,
            );
          } else {
            setImportedDeckTitle(
              `${cleanTitle || preset.title} (Barcha ${loadedCards.length} ta kartochka avvaldan mavjud va SRS tizimingizda faol)`,
            );
          }
        }
      }

      setTimeout(() => setImportedDeckTitle(null), 4000);
    } catch (err) {
      console.error('Import preset error:', err);
      ErrorNotificationService.notifyError({
        title: "To'plamni saqlashda xatolik",
        message: "Lug'at to'plamini yuklash va saqlashda uzilish bo'ldi. Qayta urinib ko'ring.",
        error: err,
        retryAction: () => handleImportPresetDeck(preset),
      });
    } finally {
      setIsImportingPreset(false);
      setPresetImportProgress(null);
    }
  };

  const handleImportDeckPart = async (part: DeckPart) => {
    setIsImportingPreset(true);
    try {
      const cleanTitle = part.title.trim();
      let subject = subjects.find((s) => {
        const cleanSubName = s.name.toLowerCase().trim();
        const cleanPTitle = cleanTitle.toLowerCase();
        return (
          cleanSubName === cleanPTitle ||
          cleanSubName.includes(cleanPTitle) ||
          cleanPTitle.includes(cleanSubName)
        );
      });

      if (!subject) {
        let color = '#8b5cf6';
        if (cleanTitle.includes('N5')) color = '#10b981';
        else if (cleanTitle.includes('N4')) color = '#3b82f6';
        else if (cleanTitle.includes('N3')) color = '#f59e0b';
        else if (cleanTitle.includes('N2')) color = '#ec4899';
        else if (cleanTitle.includes('N1')) color = '#ef4444';

        const newSub = await addSubject({
          name: cleanTitle,
          color,
          schedule: [],
        });
        if (newSub) {
          subject = newSub;
        }
      }

      if (subject) {
        const existingCards = flashcards.filter((f) => f.subjectId === subject!.id);
        const existingFronts = new Set(existingCards.map((f) => f.front.trim().toLowerCase()));

        const rawCards = part.cards || [];
        if (rawCards && rawCards.length > 0) {
          const newCards = rawCards.filter(
            (c: any) => !existingFronts.has(c.front.trim().toLowerCase()),
          );

          if (newCards.length > 0) {
            const batchCards = newCards.map((c: any) => ({
              subjectId: subject!.id,
              front: c.front,
              back: c.back,
              interval: 1,
              repetitions: 0,
              easeFactor: 2.5,
            }));

            const chunkSize = 100;
            for (let i = 0; i < batchCards.length; i += chunkSize) {
              const chunk = batchCards.slice(i, i + chunkSize);
              await addFlashcardsBatch(chunk);
            }

            setImportedDeckTitle(`${cleanTitle} (${newCards.length} ta yangi kartochka qo'shildi)`);
          } else {
            setImportedDeckTitle(`${cleanTitle} (Barcha kartochkalar mavjud)`);
          }
          setTimeout(() => setImportedDeckTitle(null), 4000);
        }
      }
    } catch (err) {
      console.error('Part import error:', err);
      ErrorNotificationService.notifyError({
        title: 'Jildni saqlashda xatolik',
        message: "Jild kartochkalarini saqlashda uzilish bo'ldi. Qayta urinib ko'ring.",
        error: err,
        retryAction: () => handleImportDeckPart(part),
      });
    } finally {
      setIsImportingPreset(false);
    }
  };

  const loadStandaloneAlbums = useCallback(async () => {
    try {
      const list = await PresetDeckService.getStandaloneAlbums();
      setStandaloneAlbums(list);
    } catch (e) {
      console.error('Error loading standalone albums:', e);
      ErrorNotificationService.notifyError({
        title: "Albomlarni yuklab bo'lmadi",
        message: 'Maxsus darslik albomlarini yuklashda xatolik yuz berdi.',
        error: e,
        retryAction: () => loadStandaloneAlbums(),
      });
    }
  }, []);

  useEffect(() => {
    loadStandaloneAlbums();
  }, [loadStandaloneAlbums]);

  const standaloneGroups: StandaloneDeckGroup[] = useMemo(() => {
    const groupMap = new Map<string, StandaloneDeckGroup>();

    standaloneAlbums.forEach((album) => {
      const rawTitle = album.title.trim();
      const baseTitle = rawTitle.replace(/\s*—\s*\d+-Qism.*/i, '').trim();

      if (!groupMap.has(baseTitle)) {
        groupMap.set(baseTitle, {
          baseTitle,
          level: album.level || 'MUSTAQIL',
          description: album.description || "Maxsus mustaqil kartochkalar to'plami.",
          totalCards: 0,
          parts: [],
        });
      }

      const grp = groupMap.get(baseTitle)!;
      grp.parts.push(album);
      grp.totalCards += album.cardCount || album.cards?.length || 0;
    });

    return Array.from(groupMap.values()).map((grp) => ({
      ...grp,
      parts: grp.parts.sort((a, b) => (a.partNumber || 1) - (b.partNumber || 1)),
    }));
  }, [standaloneAlbums]);

  const handleImportAllGroupParts = async (group: StandaloneDeckGroup) => {
    for (const part of group.parts) {
      await handleImportStandaloneAlbum(part);
    }
  };

  const handleDeleteGroup = async (group: StandaloneDeckGroup) => {
    if (
      !window.confirm(
        `"${group.baseTitle}" albomini va uning barcha ${group.parts.length} ta qismini o'chirasizmi?`,
      )
    )
      return;
    for (const part of group.parts) {
      await PresetDeckService.deleteStandaloneAlbum(part.id);
    }
    await loadStandaloneAlbums();
  };

  const [albumCreatorProps, setAlbumCreatorProps] = useState<{
    initialTitle?: string;
    initialPartName?: string;
    initialBadge?: string;
    initialMode?: 'json_upload' | 'auto_split' | 'custom_standalone';
  }>({});

  const handleImportStandaloneAlbum = async (album: PresetSubDeck) => {
    setIsImportingPreset(true);
    try {
      const rawTitle = album.title.trim();

      const subject = subjects.find((s) => {
        const cleanSubName = s.name.toLowerCase().trim();
        const cleanRaw = rawTitle.toLowerCase().trim();
        return (
          cleanSubName === cleanRaw ||
          cleanSubName.includes(cleanRaw) ||
          cleanRaw.includes(cleanSubName)
        );
      });
      let targetSubjectId = subject?.id;

      if (!targetSubjectId) {
        const newSub = await addSubject({
          name: rawTitle,
          color: '#10b981',
          icon: album.icon || '⭐',
          description: album.description,
          isArchived: false,
        });
        targetSubjectId = newSub?.id;
      }

      if (targetSubjectId && album.cards && album.cards.length > 0) {
        const existingFronts = new Set(
          flashcards
            .filter((c) => c.subjectId === targetSubjectId)
            .map((c) => c.front.trim().toLowerCase()),
        );
        const newCards = album.cards.filter(
          (c) => !existingFronts.has(c.front.trim().toLowerCase()),
        );

        if (newCards.length > 0) {
          const batchCards = newCards.map((c) => ({
            subjectId: targetSubjectId!,
            front: c.front,
            back: `${c.back} ${c.phonetic ? `(${c.phonetic})` : ''} ${c.example ? `\nExample: "${c.example}"` : ''}`.trim(),
            interval: 1,
            repetitions: 0,
            easeFactor: 2.5,
            dueDate: new Date().toISOString().split('T')[0],
            nextReviewDate: new Date().toISOString(),
            isArchived: false,
          }));

          const chunkSize = 50;
          for (let i = 0; i < batchCards.length; i += chunkSize) {
            const chunk = batchCards.slice(i, i + chunkSize);
            await addFlashcardsBatch(chunk);
          }
          setImportedDeckTitle(`${rawTitle} (${newCards.length} ta kartochka to'plamga qo'shildi)`);
        } else {
          setImportedDeckTitle(`"${rawTitle}" kartochkalari allaqachon to'plamingizda mavjud!`);
        }
        setTimeout(() => setImportedDeckTitle(null), 4000);
      }
    } catch (err) {
      console.error('Standalone album import error:', err);
      toast({
        variant: 'destructive',
        title: 'Xatolik',
        description: 'Albomni saqlashda xatolik yuz berdi.',
      });
    } finally {
      setIsImportingPreset(false);
    }
  };

  const handleDeleteStandaloneAlbum = async (album: PresetSubDeck) => {
    if (!window.confirm(`"${album.title}" maxsus albomini butunlay o'chirmoqchimisiz?`)) return;
    await PresetDeckService.deleteStandaloneAlbum(album.id);
    await loadStandaloneAlbums();
  };

  const handleRemovePresetDeck = async (preset: PresetDeck) => {
    const matchingSubject = findMatchingSubject(preset);
    if (!matchingSubject) return;

    if (
      window.confirm(
        `"${preset.title}" to'plamini va uning barcha kartochkalarini "Mening To'plamlarim"dan o'chirmoqchimisiz?`,
      )
    ) {
      try {
        await deleteSubject(matchingSubject.id);
      } catch (err) {
        console.error('Remove preset deck error:', err);
      }
    }
  };

  const toggleSelectSubject = (id: string) => {
    setSelectedSubjectIds((prev) =>
      prev.includes(id) ? prev.filter((sId) => sId !== id) : [...prev, id],
    );
  };

  const toggleSelectAll = () => {
    if (selectedSubjectIds.length === currentList.length) {
      setSelectedSubjectIds([]);
    } else {
      setSelectedSubjectIds(currentList.map((s) => s.id));
    }
  };

  const handleBatchDelete = async () => {
    if (selectedSubjectIds.length === 0) return;
    if (
      !window.confirm(
        `Siz rostdan ham tanlangan ${selectedSubjectIds.length} ta fan/to'plamni va ularning BARCHA KARTALARINI o'chirmoqchimisiz?`,
      )
    )
      return;

    for (const id of selectedSubjectIds) {
      await deleteSubject(id);
    }
    setSelectedSubjectIds([]);
  };

  const handleBatchArchive = async (archive: boolean) => {
    if (selectedSubjectIds.length === 0) return;
    for (const id of selectedSubjectIds) {
      await updateSubject(id, { isArchived: archive });
    }
    setSelectedSubjectIds([]);
  };

  const handleOpenDeckExplorer = async (preset: PresetDeck) => {
    try {
      const parts = await PresetDeckService.getDeckParts(preset);
      setExplorerDeck(preset);
      setExplorerParts(parts);
    } catch (e) {
      console.error('Error opening explorer:', e);
      ErrorNotificationService.notifyError({
        title: "Jildlar tafsilotini ochib bo'lmadi",
        message: "To'plam ichidagi bo'limlarni o'qishda xatolik yuz berdi.",
        error: e,
        retryAction: () => handleOpenDeckExplorer(preset),
      });
    }
  };

  const visiblePresetDecks = useMemo(() => PRESET_DECKS, []);

  if (studyLoading) {
    return (
      <div className="study-page">
        <PageHeader title={t('flashcards.page.title')} subtitle={t('flashcards.page.subtitle')} />
        <LoadingState />
      </div>
    );
  }

  return (
    <div className="study-page">
      <PageHeader
        title={t('flashcards.page.title')}
        subtitle={t('flashcards.page.subtitle')}
        badge={
          <span
            className={`inline-flex min-h-11 items-center rounded-full border px-ds-4 text-sm font-semibold tabular-nums ${
              totalDue > 0
                ? 'border-primary/25 bg-primary/10 text-primary'
                : 'border-border bg-surface text-muted-foreground'
            }`}
          >
            {totalDue > 0
              ? t('flashcards.page.dueBadge', { count: totalDue })
              : t('flashcards.page.dueBadgeEmpty')}
          </span>
        }
      />

      <ReviewSummary
        totalCards={studyCards.length}
        totalDue={totalDue}
        queueDue={queueBreakdown.dueCount}
        queueNew={queueBreakdown.newCount}
        queueTotal={queueBreakdown.totalCount}
        onStartAllReview={() => startStudy('all')}
        onOpenSchedule={() => setActiveTab('srs')}
        onOpenMistakes={() => setActiveTab('mistakes')}
        onOpenLibrary={() => setActiveTab('library')}
        isScheduleActive={activeTab === 'srs'}
      />

      {isAdmin && (
        <DeckManagementPanel
          onAddSubject={() => setIsAddSubjectOpen(true)}
          onOpenDocGenerator={() => setIsDocGeneratorOpen(true)}
          onOpenAIGenerator={() => setAiSubjectId('global')}
          onOpenExtractor={() => setIsExtractModalOpen(true)}
          onOpenImport={() => setImportModalOpen(true)}
          onExportAnki={handleExportAnki}
          onOpenCleaner={() => setIsAdminModalOpen(true)}
        />
      )}

      {isImportingPreset && (
        <div
          role="status"
          className="space-y-2 rounded-lg border border-primary/25 bg-primary/10 p-ds-4 text-primary"
        >
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Sparkles
              size={18}
              className="animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
            <span>
              {presetImportProgress
                ? `Saqlanmoqda: ${presetImportProgress.done}/${presetImportProgress.total} (${Math.round((presetImportProgress.done / Math.max(presetImportProgress.total, 1)) * 100)}%)`
                : 'Kutubxonadagi barcha kartochkalar bazaga saqlanmoqda...'}
            </span>
          </div>
          {presetImportProgress && (
            <div
              className="h-2 w-full overflow-hidden rounded-full bg-primary/20"
              role="progressbar"
              aria-valuenow={presetImportProgress.done}
              aria-valuemin={0}
              aria-valuemax={presetImportProgress.total}
              aria-label="Import progress"
            >
              <div
                className="h-full rounded-full bg-primary transition-all duration-300"
                style={{
                  width: `${Math.round((presetImportProgress.done / Math.max(presetImportProgress.total, 1)) * 100)}%`,
                }}
              />
            </div>
          )}
        </div>
      )}

      {importedDeckTitle && !isImportingPreset && (
        <div
          role="status"
          className="flex items-center justify-between rounded-lg border border-success/25 bg-success/10 p-ds-4 text-success"
        >
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Sparkles size={18} aria-hidden="true" />
            <span>
              "{importedDeckTitle}" to'plami va uning barcha kartochkalari muvaffaqiyatli saqlandi!
            </span>
          </div>
        </div>
      )}

      {isAdmin && isAddSubjectOpen && (
        <SubjectForm
          onClose={() => setIsAddSubjectOpen(false)}
          onSubmit={async (data) => {
            await addSubject(data);
            setIsAddSubjectOpen(false);
          }}
        />
      )}

      <ReviewTabs
        activeTab={activeTab}
        onChange={setActiveTab}
        myDecksCount={subjects.length}
        libraryCount={visiblePresetDecks.length}
      />

      <TabPanel idPrefix={REVIEW_TABS_ID_PREFIX} value="mistakes" activeValue={activeTab}>
        <Suspense fallback={<LoadingState />}>
          <MistakeNotebook />
        </Suspense>
      </TabPanel>

      <TabPanel idPrefix={REVIEW_TABS_ID_PREFIX} value="my" activeValue={activeTab}>
        <UserDeckList
          subjects={subjects}
          flashcards={flashcards}
          subTab={subTab}
          onSubTabChange={(next) => {
            setSubTab(next);
            setSelectedSubjectIds([]);
          }}
          selectedSubjectIds={selectedSubjectIds}
          onToggleSelect={toggleSelectSubject}
          onToggleSelectAll={toggleSelectAll}
          onBatchArchive={handleBatchArchive}
          onBatchDelete={handleBatchDelete}
          onToggleArchive={(subject) =>
            updateSubject(subject.id, { isArchived: !subject.isArchived })
          }
          onDeleteSubject={async (subject) => {
            if (
              window.confirm(`"${subject.name}" fani va uning barcha kartalarini o'chirasizmi?`)
            ) {
              await deleteSubject(subject.id);
            }
          }}
          onStudy={(subjectId) => startStudy(subjectId)}
          onAIGenerate={(subjectId) => setAiSubjectId(subjectId)}
          onPopulatePreset={handleImportPresetDeck}
          onExploreFolders={handleOpenDeckExplorer}
          findPresetForSubject={findPresetForSubject}
          onOpenLibrary={() => setActiveTab('library')}
          onCreateDeck={() => setIsAddSubjectOpen(true)}
          isAdmin={isAdmin}
          gridClassName={DECK_GRID_CLASS}
        />
      </TabPanel>

      <TabPanel idPrefix={REVIEW_TABS_ID_PREFIX} value="library" activeValue={activeTab}>
        <div className="space-y-ds-6">
          {isAdmin && (
            <div className="flex flex-col items-start justify-between gap-ds-4 rounded-lg border border-border bg-surface-elevated p-ds-4 md:flex-row md:items-center">
              <div className="space-y-1">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Sparkles size={16} className="text-primary" aria-hidden="true" />
                  <span>Admin Albomlar va JSON Boshqaruvi</span>
                </h3>
                <p className="ds-caption">
                  N3/N4 darajalaridagi 500+ cardli to'plamlarni 50 tadan bo'lib, 1-Qism, 2-Qism
                  albomlari tuzish yoki yangi JSON yuklash.
                </p>
              </div>
              <Button
                type="button"
                onClick={() => setIsAlbumCreatorOpen(true)}
                className="min-h-11 shrink-0 rounded-md text-xs font-semibold"
              >
                <Plus size={16} aria-hidden="true" /> Yangi Albom Yaratish (JSON Import)
              </Button>
            </div>
          )}

          {standaloneGroups.length > 0 && (
            <div className="space-y-ds-4 pt-2">
              <SectionHeader
                title={`${t('flashcards.admin.standaloneHeading')} (${standaloneGroups.length})`}
                description={t('flashcards.admin.standaloneDesc')}
              />

              <div className={DECK_GRID_CLASS}>
                {standaloneGroups.map((group) => (
                  <StandaloneDeckCard
                    key={group.baseTitle}
                    group={group}
                    isAdmin={isAdmin}
                    userSubjectNames={subjects.map((s) => s.name)}
                    isImporting={isImportingPreset}
                    onImportPart={handleImportStandaloneAlbum}
                    onImportAllParts={handleImportAllGroupParts}
                    onAddNextPart={(grp, nextPNum) => {
                      setAlbumCreatorProps({
                        initialTitle: grp.baseTitle,
                        initialPartName: `${nextPNum}-Qism`,
                        initialBadge: grp.level || 'MUSTAQIL',
                        initialMode: 'custom_standalone',
                      });
                      setIsAlbumCreatorOpen(true);
                    }}
                    onDeletePart={handleDeleteStandaloneAlbum}
                    onDeleteGroup={handleDeleteGroup}
                  />
                ))}
              </div>
            </div>
          )}

          <div className="space-y-ds-4 pt-2">
            <SectionHeader
              title={t('flashcards.admin.jlptLibraryHeading')}
              description={t('flashcards.admin.jlptLibraryDesc')}
              action={
                <span className="inline-flex items-center rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                  JLPT N5 – N1
                </span>
              }
            />

            <div className={DECK_GRID_CLASS}>
              {[...visiblePresetDecks]
                .filter((deck) => deck.level.startsWith('JLPT'))
                .map((deck) => {
                  const matchingSubject = findMatchingSubject(deck);
                  return (
                    <PresetDeckCard
                      key={deck.id}
                      deck={deck}
                      isAdded={!!matchingSubject}
                      isAdmin={isAdmin}
                      userSubjectNames={subjects.map((s) => s.name)}
                      onImport={handleImportPresetDeck}
                      onImportPart={handleImportDeckPart}
                      onRemove={handleRemovePresetDeck}
                      onAdminAudit={(deckToAudit) => setAuditingDeck(deckToAudit)}
                      onAdminAddNextPart={() => {
                        setAlbumCreatorProps({
                          initialTitle: deck.title,
                          initialBadge: deck.level,
                          initialMode: 'json_upload',
                        });
                        setIsAlbumCreatorOpen(true);
                      }}
                      onOpenFolderExplorer={(d, p) => {
                        setExplorerDeck(d);
                        setExplorerParts(p);
                      }}
                      onUpgradeClick={() => navigate('/settings')}
                    />
                  );
                })}
            </div>
          </div>
        </div>
      </TabPanel>

      <TabPanel idPrefix={REVIEW_TABS_ID_PREFIX} value="srs" activeValue={activeTab}>
        <SpacedRepetitionSchedule
          flashcards={studyCards}
          userId={user?.id}
          onStartFlashcardReview={(subjectId) => startStudy(subjectId || 'all')}
        />
      </TabPanel>

      {isAdmin && aiSubjectId && (
        <AIGeneratorModal
          isOpen={true}
          onClose={() => setAiSubjectId(null)}
          subjectId={aiSubjectId === 'global' ? undefined : aiSubjectId}
        />
      )}

      {isAdmin && (
        <>
          <AdminFlashcardManager
            isOpen={isAdminModalOpen}
            onClose={() => setIsAdminModalOpen(false)}
          />

          <AdminPresetAuditorModal
            isOpen={!!auditingDeck}
            deck={auditingDeck}
            onClose={() => setAuditingDeck(null)}
          />

          <AdminAlbumCreatorModal
            isOpen={isAlbumCreatorOpen}
            initialTitle={albumCreatorProps.initialTitle}
            initialPartName={albumCreatorProps.initialPartName}
            initialBadge={albumCreatorProps.initialBadge}
            initialMode={albumCreatorProps.initialMode}
            onClose={() => {
              setIsAlbumCreatorOpen(false);
              setAlbumCreatorProps({});
              loadStandaloneAlbums();
            }}
            onAlbumCreated={() => {
              loadStandaloneAlbums();
            }}
          />
        </>
      )}

      <LevelFolderExplorerModal
        isOpen={!!explorerDeck}
        deck={explorerDeck}
        parts={explorerParts}
        userSubjectNames={subjects.map((s) => s.name)}
        isAdmin={isAdmin}
        onClose={() => setExplorerDeck(null)}
        onImportPart={handleImportDeckPart}
        onAdminAddNextPart={() => {
          setExplorerDeck(null);
          setIsAlbumCreatorOpen(true);
        }}
      />

      {isAdmin && (
        <>
          <ImportModal
            isOpen={isImportModalOpen}
            onClose={() => setImportModalOpen(false)}
            subjects={subjects}
            onImport={onImport}
            isImporting={isImporting}
            downloadTemplate={downloadTemplate}
          />

          <ExtractVocabModal
            isOpen={isExtractModalOpen}
            onClose={() => setIsExtractModalOpen(false)}
            subjects={subjects}
          />

          <AiDocumentFlashcardModal
            isOpen={isDocGeneratorOpen}
            onClose={() => setIsDocGeneratorOpen(false)}
            subjects={subjects}
          />
        </>
      )}

      {activeStudySubjectId && (
        <FlashcardStudySession
          key={`${activeStudySubjectId}-${cardLanguage || 'all'}`}
          subjectId={activeStudySubjectId}
          cardLanguage={cardLanguage}
          onComplete={completePlanTask}
          onGoToDashboard={() => navigate('/dashboard')}
          onClose={closeStudy}
        />
      )}
    </div>
  );
};

export default DecksPage;
