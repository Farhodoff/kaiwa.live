import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Plus,
  Trash2,
  Search,
  Layers,
  CheckCircle2,
  FolderPlus,
  MessageSquare,
  Edit2,
  Upload,
  Download,
  RefreshCw,
  X,
  Sparkles,
  Headphones,
  BookOpen,
  ListChecks,
  Languages,
  GraduationCap,
  Copy,
  Eye,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CustomContentService } from '../../services/CustomContentService';
import type { JlptKanjiItem, JlptGrammarItem } from '../../data/jlptGrammarKanji';
import type { JlptGrammarQuestion } from '../../data/jlpt/grammar_data';
import type { JlptReadingPassage } from '../../data/jlptReadingData';
import { PRESET_DECKS, PresetCard } from '../../data/presetDecks';
import {
  GlobalFlashcardOverrideService,
  GlobalFlashcardOverride,
} from '../../services/GlobalFlashcardOverrideService';
import {
  ContentImportValidatorService,
  ValidationReport,
} from '../../services/ContentImportValidatorService';
import { AdminImportValidatorModal } from './AdminImportValidatorModal';
import { CurriculumQualityQueue } from './CurriculumQualityQueue';
import { useStudyData } from '../../context/StudyPlannerContext';
import { AdminScenarioManager } from './AdminScenarioManager';
import { AdminQuizManager } from './AdminQuizManager';
import { AdminChoukaiManager } from './AdminChoukaiManager';
import { AdminDokkaiManager } from './AdminDokkaiManager';
import { AdminFlashcardManager } from '../decks/AdminFlashcardManager';
import { Button } from '../ui/Button';
import { toast } from '../../hooks/use-toast';
import { ALL_JAPANESE_LESSONS } from '../../data/curriculum/curriculumLessons';
import { AdminLessonService, type AdminLessonRecord } from '../../services/AdminLessonService';
import { AdminLessonEditorModal } from './AdminLessonEditorModal';
import { AdminLessonBulkImportModal } from './AdminLessonBulkImportModal';
import type { AdminLessonLevel } from '../../services/AdminLessonService';
import {
  ContentImportHistoryService,
  type ContentImportBatch,
} from '../../services/ContentImportHistoryService';

type ContentTab =
  | 'kanji'
  | 'grammar'
  | 'dokkai'
  | 'quiz'
  | 'choukai'
  | 'flashcards'
  | 'scenarios'
  | 'lessons'
  | 'history';

const CONTENT_TABS = new Set<ContentTab>([
  'kanji',
  'grammar',
  'dokkai',
  'quiz',
  'choukai',
  'flashcards',
  'scenarios',
  'lessons',
  'history',
]);

export const AdminContentStudio: React.FC = () => {
  const navigate = useNavigate();
  const { subjects, addSubject, addFlashcardsBatch } = useStudyData();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('content');
  const activeSubTab: ContentTab = CONTENT_TABS.has(requestedTab as ContentTab)
    ? (requestedTab as ContentTab)
    : 'kanji';

  const setActiveSubTab = useCallback(
    (tab: ContentTab) => {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.set('section', 'content');
      nextParams.set('content', tab);
      setSearchParams(nextParams);
    },
    [searchParams, setSearchParams],
  );

  const [isSyncing, setIsSyncing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const flashcardFileInputRef = useRef<HTMLInputElement | null>(null);

  // === KANJI STATE ===
  const [customKanjiList, setCustomKanjiList] = useState<JlptKanjiItem[]>([]);
  const [kanjiSearch, setKanjiSearch] = useState('');
  const [editingKanji, setEditingKanji] = useState<JlptKanjiItem | null>(null);
  const [showBulkKanjiModal, setShowBulkKanjiModal] = useState(false);
  const [bulkKanjiText, setBulkKanjiText] = useState('');

  const [kanjiForm, setKanjiForm] = useState<{
    kanji: string;
    level: 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
    onyomi: string;
    kunyomi: string;
    meaningUz: string;
    strokeCount: number;
    exampleWord: string;
    exampleReading: string;
    exampleMeaning: string;
  }>({
    kanji: '',
    level: 'N5',
    onyomi: '',
    kunyomi: '',
    meaningUz: '',
    strokeCount: 4,
    exampleWord: '',
    exampleReading: '',
    exampleMeaning: '',
  });

  // === GRAMMAR STATE ===
  const [customGrammarList, setCustomGrammarList] = useState<JlptGrammarItem[]>([]);
  const [grammarSearch, setGrammarSearch] = useState('');
  const [editingGrammar, setEditingGrammar] = useState<JlptGrammarItem | null>(null);
  const [showBulkGrammarModal, setShowBulkGrammarModal] = useState(false);
  const [bulkGrammarText, setBulkGrammarText] = useState('');

  const [grammarForm, setGrammarForm] = useState<{
    title: string;
    level: 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
    romaji: string;
    meaningUz: string;
    structure: string;
    exampleJa: string;
    exampleRomaji: string;
    exampleUz: string;
  }>({
    title: '',
    level: 'N5',
    romaji: '',
    meaningUz: '',
    structure: '',
    exampleJa: '',
    exampleRomaji: '',
    exampleUz: '',
  });

  // === FLASHCARD BATCH STATE ===
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [newSubjectName, setNewSubjectName] = useState('');
  const [isCreatingNewSubject, setIsCreatingNewSubject] = useState(false);
  const [singleFront, setSingleFront] = useState('');
  const [singleBack, setSingleBack] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [bulkSeparator, setBulkSeparator] = useState<'dash' | 'tab' | 'comma'>('dash');
  const [uploadFolder, setUploadFolder] = useState<'selected' | 'N5' | 'N4' | 'N3' | 'N2' | 'N1'>(
    'selected',
  );

  const [customQuizList, setCustomQuizList] = useState<JlptGrammarQuestion[]>([]);
  const [customDokkaiList, setCustomDokkaiList] = useState<JlptReadingPassage[]>([]);

  // Preset Decks Explorer State
  const [selectedPresetDeckId, setSelectedPresetDeckId] = useState<string>('');
  const [presetDeckCards, setPresetDeckCards] = useState<PresetCard[]>([]);
  const [isLoadingPresetCards, setIsLoadingPresetCards] = useState(false);
  const [presetCardSearch, setPresetCardSearch] = useState('');
  const [showFlashcardManagerModal, setShowFlashcardManagerModal] = useState(false);
  const [editingPresetCard, setEditingPresetCard] = useState<PresetCard | null>(null);
  const [editFront, setEditFront] = useState('');
  const [editPhonetic, setEditPhonetic] = useState('');
  const [editBack, setEditBack] = useState('');
  const [editExample, setEditExample] = useState('');
  const [isSavingCardOverride, setIsSavingCardOverride] = useState(false);

  // Pre-flight Validator State
  const [validatorReport, setValidatorReport] = useState<ValidationReport<any> | null>(null);
  const [showValidatorModal, setShowValidatorModal] = useState(false);
  const [activeImportKind, setActiveImportKind] = useState<'kanji' | 'grammar' | null>(null);
  const [isExecutingImport, setIsExecutingImport] = useState(false);

  // Workflow Status Filters
  const [kanjiStatusFilter, setKanjiStatusFilter] = useState<
    'ALL' | 'draft' | 'review' | 'published'
  >('ALL');
  const [grammarStatusFilter, setGrammarStatusFilter] = useState<
    'ALL' | 'draft' | 'review' | 'published'
  >('ALL');

  // Lessons Tab State
  const [selectedBookLevel, setSelectedBookLevel] = useState<
    'ALL' | 'N5' | 'N4' | 'N3' | 'N2' | 'N1'
  >('ALL');
  const [showCurriculumQualityModal, setShowCurriculumQualityModal] = useState(false);
  const [showAddLessonModal, setShowAddLessonModal] = useState(false);
  const [showBulkLessonImport, setShowBulkLessonImport] = useState(false);
  const [customLessons, setCustomLessons] = useState<AdminLessonRecord[]>([]);
  const [editingLesson, setEditingLesson] = useState<AdminLessonRecord | null>(null);
  const [lessonsLoading, setLessonsLoading] = useState(false);
  const [isCreatingLesson, setIsCreatingLesson] = useState(false);
  const [importHistory, setImportHistory] = useState<ContentImportBatch[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [lessonForm, setLessonForm] = useState({
    title: '',
    book: 'Minna no Nihongo 1',
    level: 'N5' as 'N5' | 'N4' | 'N3' | 'N2' | 'N1',
    unit: 'Unit 1',
    description: '',
    estimatedMinutes: 25,
    status: 'draft' as 'draft' | 'review',
  });

  const canonicalLessons = useMemo(
    () =>
      ALL_JAPANESE_LESSONS.filter(
        (lesson) => selectedBookLevel === 'ALL' || lesson.level === selectedBookLevel,
      ),
    [selectedBookLevel],
  );

  const visibleCustomLessons = useMemo(
    () =>
      customLessons.filter(
        (lesson) => selectedBookLevel === 'ALL' || lesson.level === selectedBookLevel,
      ),
    [customLessons, selectedBookLevel],
  );

  const nextLessonNumberByLevel = useMemo(() => {
    const levels: AdminLessonLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1'];
    return Object.fromEntries(
      levels.map((level) => {
        const canonicalMax = ALL_JAPANESE_LESSONS.filter((lesson) => lesson.level === level).reduce(
          (max, lesson) => Math.max(max, lesson.lessonNumber),
          0,
        );
        const customMax = customLessons
          .filter((lesson) => lesson.level === level)
          .reduce((max, lesson) => Math.max(max, lesson.lesson_number), 0);
        return [level, Math.max(canonicalMax, customMax) + 1];
      }),
    ) as Record<AdminLessonLevel, number>;
  }, [customLessons]);

  const loadCustomLessons = useCallback(async () => {
    setLessonsLoading(true);
    try {
      setCustomLessons(await AdminLessonService.list());
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Yangi darslar yuklanmadi',
        description: error instanceof Error ? error.message : 'Server bilan aloqa xatosi.',
      });
    } finally {
      setLessonsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeSubTab === 'lessons') void loadCustomLessons();
  }, [activeSubTab, loadCustomLessons]);

  const loadImportHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      setImportHistory(await ContentImportHistoryService.list());
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Import tarixi yuklanmadi',
        description: error instanceof Error ? error.message : 'Server xatosi.',
      });
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeSubTab === 'history') void loadImportHistory();
  }, [activeSubTab, loadImportHistory]);

  const handleCreateLesson = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isCreatingLesson) return;

    const canonicalMax = ALL_JAPANESE_LESSONS.filter(
      (lesson) => lesson.level === lessonForm.level,
    ).reduce((max, lesson) => Math.max(max, lesson.lessonNumber), 0);
    const customMax = customLessons
      .filter((lesson) => lesson.level === lessonForm.level)
      .reduce((max, lesson) => Math.max(max, lesson.lesson_number), 0);

    setIsCreatingLesson(true);
    try {
      const created = await AdminLessonService.create({
        title: lessonForm.title,
        book: lessonForm.book,
        level: lessonForm.level,
        unitTitle: lessonForm.unit,
        description: lessonForm.description,
        estimatedMinutes: lessonForm.estimatedMinutes,
        status: lessonForm.status,
        lessonNumber: Math.max(canonicalMax, customMax) + 1,
      });

      setCustomLessons((current) => [created, ...current]);
      toast({
        title: '✅ Dars serverga saqlandi',
        description: `『${created.title}』 ${created.status === 'review' ? 'tekshiruvga yuborildi' : 'qoralama sifatida yaratildi'}.`,
      });
      setShowAddLessonModal(false);
      setLessonForm({
        title: '',
        book: 'Minna no Nihongo 1',
        level: 'N5',
        unit: 'Unit 1',
        description: '',
        estimatedMinutes: 25,
        status: 'draft',
      });
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Dars saqlanmadi',
        description: error instanceof Error ? error.message : 'Noma’lum xatolik yuz berdi.',
      });
    } finally {
      setIsCreatingLesson(false);
    }
  };

  const handleDeleteLesson = async (lesson: AdminLessonRecord) => {
    if (!window.confirm(`“${lesson.title}” darsini butunlay o‘chirasizmi?`)) return;
    try {
      await AdminLessonService.delete(lesson.id);
      setCustomLessons((current) => current.filter((item) => item.id !== lesson.id));
      toast({ title: 'Dars o‘chirildi', description: lesson.title });
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Dars o‘chirilmadi',
        description: error instanceof Error ? error.message : 'Noma’lum xatolik.',
      });
    }
  };

  const handleDuplicateLesson = async (lesson: AdminLessonRecord) => {
    const canonicalMax = ALL_JAPANESE_LESSONS.filter((item) => item.level === lesson.level).reduce(
      (max, item) => Math.max(max, item.lessonNumber),
      0,
    );
    const customMax = customLessons
      .filter((item) => item.level === lesson.level)
      .reduce((max, item) => Math.max(max, item.lesson_number), 0);

    try {
      const duplicated = await AdminLessonService.duplicate(lesson, {
        lessonNumber: Math.max(canonicalMax, customMax) + 1,
      });
      setCustomLessons((current) => [duplicated, ...current]);
      setEditingLesson(duplicated);
      toast({
        title: 'Dars qoralama sifatida nusxalandi',
        description: duplicated.title,
      });
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Dars nusxalanmadi',
        description: error instanceof Error ? error.message : 'Noma’lum xatolik.',
      });
    }
  };

  // Load custom content on mount
  const reloadContent = () => {
    setCustomKanjiList(CustomContentService.getCustomKanji());
    setCustomGrammarList(CustomContentService.getCustomGrammar());
    setCustomQuizList(CustomContentService.getCustomQuizQuestions());
    setCustomDokkaiList(CustomContentService.getCustomReadingPassages());
  };

  useEffect(() => {
    reloadContent();
  }, []);

  // When selectedPresetDeckId changes, load its cards
  useEffect(() => {
    if (!selectedPresetDeckId) {
      setPresetDeckCards([]);
      return;
    }
    const deck = PRESET_DECKS.find((d) => d.id === selectedPresetDeckId);
    if (!deck) return;
    setIsLoadingPresetCards(true);
    deck
      .loadCards()
      .then((cards) => setPresetDeckCards(cards))
      .catch((err) => {
        console.error('Failed to load preset cards:', err);
        toast({ variant: 'destructive', title: 'Kartalarni yuklab bo‘lmadi' });
      })
      .finally(() => setIsLoadingPresetCards(false));
  }, [selectedPresetDeckId]);

  const handleEditPresetCardClick = (card: PresetCard) => {
    setEditingPresetCard(card);
    setEditFront(card.front);
    setEditPhonetic(card.phonetic || '');
    setEditBack(card.back);
    setEditExample(card.example || '');
  };

  const handleSavePresetCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPresetCard) return;
    setIsSavingCardOverride(true);
    try {
      const override: GlobalFlashcardOverride = {
        word: editingPresetCard.front,
        front: editFront.trim() || editingPresetCard.front,
        phonetic: editPhonetic.trim() || undefined,
        back: editBack.trim(),
        example: editExample.trim() || undefined,
        deck_id: selectedPresetDeckId,
      };

      await GlobalFlashcardOverrideService.saveGlobalOverride(override);

      // Refresh loaded cards
      setPresetDeckCards((prev) =>
        prev.map((c) =>
          c.front === editingPresetCard.front
            ? {
                ...c,
                front: editFront.trim() || c.front,
                back: editBack.trim() || c.back,
                phonetic: editPhonetic.trim() || c.phonetic,
                example: editExample.trim() || c.example,
              }
            : c,
        ),
      );

      toast({
        title: '✅ Karta yangilandi',
        description: `"${editingPresetCard.front}" uchun global tuzatish saqlandi.`,
      });
      setEditingPresetCard(null);
    } catch {
      toast({ variant: 'destructive', title: 'Saqlashda xatolik yuz berdi' });
    } finally {
      setIsSavingCardOverride(false);
    }
  };

  // Sync from DB handler
  const handleSyncFromDb = async () => {
    setIsSyncing(true);
    try {
      const { kanjiCount, grammarCount, quizCount, choukaiCount, dokkaiCount } =
        await CustomContentService.syncFromSupabase();
      reloadContent();
      toast({
        title: '☁️ Supabase bilan sinxronlandi',
        description: `${kanjiCount} Kanji, ${grammarCount} Grammatika, ${dokkaiCount} Dokkai, ${choukaiCount} Choukai va ${quizCount} Test yangilandi.`,
      });
    } catch {
      toast({
        variant: 'destructive',
        title: 'Sinxronizatsiya xatosi',
        description: 'Serverdan ma‘lumotlarni yuklab bo‘lmadi, lokal kesh faol.',
      });
    } finally {
      setIsSyncing(false);
    }
  };

  // Export JSON Backup handler
  const handleExportBackup = () => {
    const jsonStr = CustomContentService.exportBackupJSON();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kaiwa_live_content_backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast({
      title: '📥 JSON Zaxira yuklandi',
      description: 'Barcha maxsus kanji, grammatika va test savollari faylga saqlandi.',
    });
  };

  // Import JSON Backup file
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const { kanjiResult, grammarResult, quizResult } =
        await CustomContentService.importBackupJSON(text);
      reloadContent();
      toast({
        title: '📤 Zaxira nusxa tiklandi',
        description: `Kanji: +${kanjiResult.added}, Grammatika: +${grammarResult.added}, Testlar: +${quizResult.added}`,
      });
    } catch {
      toast({
        variant: 'destructive',
        title: 'Faylni o‘qishda xatolik',
        description: 'JSON fayl formati yaroqsiz.',
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Set default subject if available
  useEffect(() => {
    if (subjects.length > 0 && !selectedSubjectId) {
      const active = subjects.find((s) => !s.isArchived);
      if (active) setSelectedSubjectId(active.id);
    }
  }, [subjects, selectedSubjectId]);

  const parseFlashcardJson = (text: string): Array<{ front: string; back: string }> => {
    const parsed = JSON.parse(text);
    const rows = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.cards) ? parsed.cards : [];

    return rows
      .map((row: any) => {
        const frontRaw =
          row?.front ?? row?.question ?? row?.word ?? row?.ja ?? row?.jp ?? row?.term;
        const backRaw =
          row?.back ??
          row?.answer ??
          row?.meaning ??
          row?.translation ??
          row?.uz ??
          row?.definition;

        const front = String(frontRaw ?? '').trim();
        const back = String(backRaw ?? '').trim();
        if (!front || !back) return null;
        return { front, back };
      })
      .filter(Boolean) as Array<{ front: string; back: string }>;
  };

  const parseFlashcardDelimitedText = (text: string): Array<{ front: string; back: string }> => {
    const lines = text
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    return lines
      .map((line) => {
        const separators = ['\t', ',', ';', '|', ' - ', '-'];
        let front = '';
        let back = '';

        for (const sep of separators) {
          const parts = line.split(sep);
          if (parts.length >= 2) {
            front = parts[0].trim();
            back = parts.slice(1).join(sep).trim();
            break;
          }
        }

        if (!front || !back) return null;
        return { front, back };
      })
      .filter(Boolean) as Array<{ front: string; back: string }>;
  };

  const resolveFolderSubject = async (): Promise<string | null> => {
    if (uploadFolder === 'selected') {
      return selectedSubjectId || null;
    }

    const levelName = `JLPT ${uploadFolder} Asosiy Lug'at`;
    const existing = subjects.find(
      (s) => !s.isArchived && s.name.toLowerCase().includes(`jlpt ${uploadFolder.toLowerCase()}`),
    );
    if (existing?.id) return existing.id;

    const palette: Record<'N5' | 'N4' | 'N3' | 'N2' | 'N1', string> = {
      N5: '#22C55E',
      N4: '#06B6D4',
      N3: '#3B82F6',
      N2: '#8B5CF6',
      N1: '#F43F5E',
    };

    const created = await addSubject({
      name: levelName,
      color: palette[uploadFolder],
      schedule: [],
      description: `Admin import: JLPT ${uploadFolder} folder`,
      icon: '🎌',
    });

    if (created?.id) {
      setSelectedSubjectId(created.id);
      return created.id;
    }

    return null;
  };

  const handleFlashcardFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const targetSubjectId = await resolveFolderSubject();
      if (!targetSubjectId) {
        toast({
          variant: 'destructive',
          title: 'To‘plam topilmadi',
          description: 'Avval mavjud to‘plamni tanlang yoki JLPT folderni belgilang.',
        });
        return;
      }

      const rawText = await file.text();
      const isJson = file.name.toLowerCase().endsWith('.json');

      const rows = isJson ? parseFlashcardJson(rawText) : parseFlashcardDelimitedText(rawText);
      if (rows.length === 0) {
        toast({
          variant: 'destructive',
          title: 'Yaroqli kartalar topilmadi',
          description:
            'JSON uchun front/back juftligini, CSV/TXT uchun ajratkich formatini tekshiring.',
        });
        return;
      }

      await addFlashcardsBatch(
        rows.map((row) => ({
          front: row.front,
          back: row.back,
          subjectId: targetSubjectId,
        })),
      );
      await ContentImportHistoryService.record({
        content_type: 'flashcards',
        file_name: file.name,
        source_type: isJson ? 'json' : 'csv',
        total_count: rows.length,
        added_count: rows.length,
        updated_count: 0,
        failed_count: 0,
        status: 'completed',
        error_details: [],
        completed_at: new Date().toISOString(),
      });

      toast({
        title: '📥 Fayldan fleshkartalar yuklandi',
        description: `${rows.length} ta karta muvaffaqiyatli qo‘shildi (${uploadFolder === 'selected' ? 'tanlangan to‘plam' : `JLPT ${uploadFolder}`} folder).`,
      });
    } catch {
      toast({
        variant: 'destructive',
        title: 'Faylni yuklashda xatolik',
        description: 'JSON/CSV formatini tekshirib qayta urinib ko‘ring.',
      });
    } finally {
      if (flashcardFileInputRef.current) flashcardFileInputRef.current.value = '';
    }
  };

  // Handle Kanji submit
  const handleSaveKanji = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kanjiForm.kanji.trim() || !kanjiForm.meaningUz.trim()) {
      toast({
        variant: 'destructive',
        title: 'Maydonlar to‘liq emas',
        description: 'Kamida Kanji belgisi va uning ma‘nosini kiriting.',
      });
      return;
    }

    const newItem: JlptKanjiItem = {
      id: `custom-k-${Date.now()}`,
      kanji: kanjiForm.kanji.trim(),
      level: kanjiForm.level,
      onyomi: kanjiForm.onyomi.trim() || '-',
      kunyomi: kanjiForm.kunyomi.trim() || '-',
      meaningUz: kanjiForm.meaningUz.trim(),
      strokeCount: Number(kanjiForm.strokeCount) || 1,
      examples: kanjiForm.exampleWord.trim()
        ? [
            {
              word: kanjiForm.exampleWord.trim(),
              reading: kanjiForm.exampleReading.trim() || kanjiForm.exampleWord.trim(),
              meaning: kanjiForm.exampleMeaning.trim() || kanjiForm.meaningUz.trim(),
            },
          ]
        : [],
    };

    const success = await CustomContentService.saveCustomKanji(newItem);
    if (success) {
      toast({
        title: '✅ Kanji saqlandi',
        description: `『${newItem.kanji}』muvaffaqiyatli qo‘shildi va JLPT sahifasida ko‘rinadi.`,
      });
      setKanjiForm({
        kanji: '',
        level: kanjiForm.level,
        onyomi: '',
        kunyomi: '',
        meaningUz: '',
        strokeCount: 4,
        exampleWord: '',
        exampleReading: '',
        exampleMeaning: '',
      });
      reloadContent();
    } else {
      toast({
        variant: 'destructive',
        title: 'Xatolik',
        description: 'Kanjini saqlashda muammo yuz berdi.',
      });
    }
  };

  // Handle Edit Kanji submit
  const handleUpdateKanji = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingKanji || !editingKanji.kanji.trim() || !editingKanji.meaningUz.trim()) return;

    const success = await CustomContentService.updateCustomKanji(editingKanji.id, {
      kanji: editingKanji.kanji.trim(),
      level: editingKanji.level,
      onyomi: editingKanji.onyomi?.trim() || '-',
      kunyomi: editingKanji.kunyomi?.trim() || '-',
      meaningUz: editingKanji.meaningUz.trim(),
      strokeCount: Number(editingKanji.strokeCount) || 1,
      examples: editingKanji.examples || [],
    });

    if (success) {
      toast({
        title: '✅ Kanji yangilandi',
        description: `『${editingKanji.kanji}』 ma’lumotlari saqlandi.`,
      });
      setEditingKanji(null);
      reloadContent();
    } else {
      toast({
        variant: 'destructive',
        title: 'Xatolik',
        description: 'Kanjini yangilashda xatolik yuz berdi.',
      });
    }
  };

  const handleDeleteKanji = async (id: string, kanji: string) => {
    if (!window.confirm(`Haqiqatan ham 『${kanji}』 Kanjisini o'chirmoqchimisiz?`)) return;
    const success = await CustomContentService.deleteCustomKanji(id);
    if (success) {
      toast({ title: '🗑️ Kanji o‘chirildi' });
      reloadContent();
    } else {
      toast({
        variant: 'destructive',
        title: 'Kanji o‘chirilmadi',
        description: 'Qayta urinib ko‘ring.',
      });
    }
  };

  // Handle Kanji Bulk Import with Pre-flight Validation
  const parsedBulkKanji = useMemo(() => {
    return CustomContentService.parseKanjiInput(bulkKanjiText);
  }, [bulkKanjiText]);

  const handlePreValidateBulkKanji = () => {
    if (parsedBulkKanji.length === 0) {
      toast({ variant: 'destructive', title: 'Hech qanday to‘g‘ri formatdagi kanji topilmadi' });
      return;
    }
    const report = ContentImportValidatorService.validateKanji(parsedBulkKanji, customKanjiList);
    setValidatorReport(report);
    setActiveImportKind('kanji');
    setShowBulkKanjiModal(false);
    setShowValidatorModal(true);
  };

  // Handle Grammar submit
  const handleSaveGrammar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grammarForm.title.trim() || !grammarForm.meaningUz.trim()) {
      toast({
        variant: 'destructive',
        title: 'Maydonlar to‘liq emas',
        description: 'Kamida grammatika qolipi nomi va uning ma‘nosini kiriting.',
      });
      return;
    }

    const newItem: JlptGrammarItem = {
      id: `custom-g-${Date.now()}`,
      title: grammarForm.title.trim(),
      level: grammarForm.level,
      romaji: grammarForm.romaji.trim() || grammarForm.title.trim(),
      meaningUz: grammarForm.meaningUz.trim(),
      structure: grammarForm.structure.trim() || grammarForm.title.trim(),
      examples: grammarForm.exampleJa.trim()
        ? [
            {
              ja: grammarForm.exampleJa.trim(),
              romaji: grammarForm.exampleRomaji.trim() || '',
              uz: grammarForm.exampleUz.trim() || grammarForm.meaningUz.trim(),
            },
          ]
        : [],
    };

    const success = await CustomContentService.saveCustomGrammar(newItem);
    if (success) {
      toast({
        title: '✅ Grammatika saqlandi',
        description: `『${newItem.title}』 muvaffaqiyatli qo‘shildi va JLPT bo‘limida faollashdi.`,
      });
      setGrammarForm({
        title: '',
        level: grammarForm.level,
        romaji: '',
        meaningUz: '',
        structure: '',
        exampleJa: '',
        exampleRomaji: '',
        exampleUz: '',
      });
      reloadContent();
    } else {
      toast({
        variant: 'destructive',
        title: 'Xatolik',
        description: 'Grammatikani saqlashda xatolik yuz berdi.',
      });
    }
  };

  // Handle Edit Grammar submit
  const handleUpdateGrammar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGrammar || !editingGrammar.title.trim() || !editingGrammar.meaningUz.trim()) return;

    const success = await CustomContentService.updateCustomGrammar(editingGrammar.id, {
      title: editingGrammar.title.trim(),
      level: editingGrammar.level,
      romaji: editingGrammar.romaji?.trim() || editingGrammar.title.trim(),
      meaningUz: editingGrammar.meaningUz.trim(),
      structure: editingGrammar.structure?.trim() || '',
      examples: editingGrammar.examples || [],
    });

    if (success) {
      toast({
        title: '✅ Grammatika yangilandi',
        description: `『${editingGrammar.title}』 saqlandi.`,
      });
      setEditingGrammar(null);
      reloadContent();
    } else {
      toast({
        variant: 'destructive',
        title: 'Xatolik',
        description: 'Grammatikani yangilashda xatolik yuz berdi.',
      });
    }
  };

  const handleDeleteGrammar = async (id: string, title: string) => {
    if (!window.confirm(`Haqiqatan ham 『${title}』 grammatika qoidasini o'chirmoqchimisiz?`))
      return;
    const success = await CustomContentService.deleteCustomGrammar(id);
    if (success) {
      toast({ title: '🗑️ Grammatika o‘chirildi' });
      reloadContent();
    } else {
      toast({
        variant: 'destructive',
        title: 'Grammatika o‘chirilmadi',
        description: 'Qayta urinib ko‘ring.',
      });
    }
  };

  // Handle Grammar Bulk Import with Pre-flight Validation
  const parsedBulkGrammar = useMemo(() => {
    return CustomContentService.parseGrammarInput(bulkGrammarText);
  }, [bulkGrammarText]);

  const handlePreValidateBulkGrammar = () => {
    if (parsedBulkGrammar.length === 0) {
      toast({
        variant: 'destructive',
        title: 'Hech qanday to‘g‘ri formatdagi grammatika topilmadi',
      });
      return;
    }
    const report = ContentImportValidatorService.validateGrammar(
      parsedBulkGrammar,
      customGrammarList,
    );
    setValidatorReport(report);
    setActiveImportKind('grammar');
    setShowBulkGrammarModal(false);
    setShowValidatorModal(true);
  };

  // Confirm Import Handler from Validator Modal
  const handleConfirmImport = async (
    items: any[],
    options: { overwriteExisting: boolean; defaultStatus: 'draft' | 'review' | 'published' },
  ) => {
    setIsExecutingImport(true);
    try {
      if (activeImportKind === 'kanji') {
        const result = await CustomContentService.bulkImportKanji(items, options);
        await ContentImportHistoryService.record({
          content_type: 'kanji',
          file_name: null,
          source_type: 'manual',
          total_count: items.length,
          added_count: result.added,
          updated_count: result.updated,
          failed_count: result.failed,
          status: 'completed',
          error_details: [],
          completed_at: new Date().toISOString(),
        });
        toast({
          title: '⚡ Ommaviy Kanji yuklandi',
          description: `Qo‘shildi: ${result.added} ta, Yangilandi: ${result.updated} ta, Xatolar: ${result.failed}`,
        });
        setBulkKanjiText('');
      } else if (activeImportKind === 'grammar') {
        const result = await CustomContentService.bulkImportGrammar(items, options);
        await ContentImportHistoryService.record({
          content_type: 'grammar',
          file_name: null,
          source_type: 'manual',
          total_count: items.length,
          added_count: result.added,
          updated_count: result.updated,
          failed_count: result.failed,
          status: 'completed',
          error_details: [],
          completed_at: new Date().toISOString(),
        });
        toast({
          title: '⚡ Ommaviy Grammatika yuklandi',
          description: `Qo‘shildi: ${result.added} ta, Yangilandi: ${result.updated} ta, Xatolar: ${result.failed}`,
        });
        setBulkGrammarText('');
      }
      setShowValidatorModal(false);
      setValidatorReport(null);
      reloadContent();
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Import xatosi',
        description: err.message || 'Import qilishda xatolik yuz berdi',
      });
    } finally {
      setIsExecutingImport(false);
    }
  };

  // Workflow status transition handler (draft -> review -> published)
  const handleTransitionStatus = async (
    kind: 'kanji' | 'grammar',
    id: string,
    currentStatus: 'draft' | 'review' | 'published' = 'published',
  ) => {
    const nextStatus: 'draft' | 'review' | 'published' =
      currentStatus === 'draft' ? 'review' : currentStatus === 'review' ? 'published' : 'draft';

    const success = await CustomContentService.updateWorkflowStatus(kind, id, nextStatus);
    if (success) {
      toast({
        title: 'Holat yangilandi',
        description: `Status: ${
          nextStatus === 'draft'
            ? '📝 Qoralama (Draft)'
            : nextStatus === 'review'
              ? '🔍 Tekshiruvda (Review)'
              : '✅ Nashr etilgan (Published)'
        }`,
      });
      reloadContent();
    }
  };

  // Handle Single Flashcard submit
  const handleAddSingleCard = async (e: React.FormEvent) => {
    e.preventDefault();
    let targetSubId = selectedSubjectId;

    if (isCreatingNewSubject) {
      if (!newSubjectName.trim()) {
        toast({ variant: 'destructive', title: 'To‘plam nomini kiriting' });
        return;
      }
      try {
        const newSub = await addSubject({
          name: newSubjectName.trim(),
          color: '#3B82F6',
          schedule: [],
          description: 'Admin tomonidan yaratilgan to‘plam',
        });
        if (newSub?.id) {
          targetSubId = newSub.id;
          setSelectedSubjectId(newSub.id);
          setIsCreatingNewSubject(false);
          setNewSubjectName('');
        }
      } catch {
        toast({ variant: 'destructive', title: 'To‘plam ochishda xatolik' });
        return;
      }
    }

    if (!targetSubId) {
      toast({ variant: 'destructive', title: 'Mavzu (to‘plam)ni tanlang' });
      return;
    }

    if (!singleFront.trim() || !singleBack.trim()) {
      toast({ variant: 'destructive', title: 'Karta old va orqa qismini to‘ldiring' });
      return;
    }

    try {
      await addFlashcardsBatch([
        {
          front: singleFront.trim(),
          back: singleBack.trim(),
          subjectId: targetSubId,
        },
      ]);
      toast({ title: '🃏 Fleshkarta yaratildi', description: `『${singleFront}』saqlandi.` });
      setSingleFront('');
      setSingleBack('');
    } catch {
      toast({ variant: 'destructive', title: 'Fleshkartani saqlashda xatolik' });
    }
  };

  // Handle Bulk Flashcards submit
  const handleAddBulkCards = async (e: React.FormEvent) => {
    e.preventDefault();
    let targetSubId = selectedSubjectId;

    if (isCreatingNewSubject) {
      if (!newSubjectName.trim()) {
        toast({ variant: 'destructive', title: 'To‘plam nomini kiriting' });
        return;
      }
      const newSub = await addSubject({
        name: newSubjectName.trim(),
        color: '#10B981',
        schedule: [],
        description: 'Admin tomonidan ommaviy yuklangan to‘plam',
      });
      if (newSub?.id) {
        targetSubId = newSub.id;
        setSelectedSubjectId(newSub.id);
        setIsCreatingNewSubject(false);
        setNewSubjectName('');
      }
    }

    if (!targetSubId) {
      toast({ variant: 'destructive', title: 'To‘plamni tanlang' });
      return;
    }

    const lines = bulkText.split('\n');
    const cardsToInsert: Array<{ front: string; back: string; subjectId: string }> = [];

    lines.forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed) return;

      let front = '';
      let back = '';

      if (bulkSeparator === 'dash') {
        const parts = trimmed.split('-');
        if (parts.length >= 2) {
          front = parts[0].trim();
          back = parts.slice(1).join('-').trim();
        }
      } else if (bulkSeparator === 'tab') {
        const parts = trimmed.split('\t');
        if (parts.length >= 2) {
          front = parts[0].trim();
          back = parts.slice(1).join('\t').trim();
        }
      } else if (bulkSeparator === 'comma') {
        const parts = trimmed.split(',');
        if (parts.length >= 2) {
          front = parts[0].trim();
          back = parts.slice(1).join(',').trim();
        }
      }

      if (front && back) {
        cardsToInsert.push({
          front,
          back,
          subjectId: targetSubId!,
        });
      }
    });

    if (cardsToInsert.length === 0) {
      toast({
        variant: 'destructive',
        title: 'Kartalar topilmadi',
        description: 'Formatni tekshiring (masalan: Yaponcha - O‘zbekcha).',
      });
      return;
    }

    try {
      await addFlashcardsBatch(cardsToInsert);
      await ContentImportHistoryService.record({
        content_type: 'flashcards',
        file_name: null,
        source_type: 'manual',
        total_count: cardsToInsert.length,
        added_count: cardsToInsert.length,
        updated_count: 0,
        failed_count: 0,
        status: 'completed',
        error_details: [],
        completed_at: new Date().toISOString(),
      });
      toast({
        title: '⚡ Ommaviy kartalar yuklandi',
        description: `${cardsToInsert.length} ta fleshkarta to‘plamga muvaffaqiyatli saqlandi.`,
      });
      setBulkText('');
    } catch {
      toast({ variant: 'destructive', title: 'Kartalarni saqlashda muammo yuz berdi' });
    }
  };

  // Filtered lists
  // Filtered lists with Workflow Status filter
  const filteredKanji = customKanjiList.filter((k) => {
    const status = k.status || 'published';
    if (kanjiStatusFilter !== 'ALL' && status !== kanjiStatusFilter) return false;

    if (!kanjiSearch.trim()) return true;
    const q = kanjiSearch.toLowerCase();
    return (
      k.kanji.includes(kanjiSearch) ||
      k.meaningUz.toLowerCase().includes(q) ||
      k.onyomi.toLowerCase().includes(q) ||
      k.kunyomi.toLowerCase().includes(q) ||
      k.level.toLowerCase().includes(q)
    );
  });

  const filteredGrammar = customGrammarList.filter((g) => {
    const status = g.status || 'published';
    if (grammarStatusFilter !== 'ALL' && status !== grammarStatusFilter) return false;

    if (!grammarSearch.trim()) return true;
    const q = grammarSearch.toLowerCase();
    return (
      g.title.toLowerCase().includes(q) ||
      g.meaningUz.toLowerCase().includes(q) ||
      g.level.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Hidden file input for JSON restore */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept=".json"
        className="hidden"
      />

      {/* Hidden file input for flashcard CSV/JSON upload */}
      <input
        type="file"
        ref={flashcardFileInputRef}
        onChange={handleFlashcardFileUpload}
        accept=".json,.csv,.txt"
        className="hidden"
      />

      <header className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.16em] text-primary">
            Admin
          </p>
          <h2 className="text-xl font-bold tracking-tight text-foreground">Kontent boshqaruvi</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            JLPT materiallarini qo‘shing, tahrirlang va zaxiralang.
          </p>
        </div>

        {/* Global Action Tools */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleSyncFromDb}
            disabled={isSyncing}
            className="flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            title="Supabase DB dagi yangi kanji va grammatikalarni yuklab olish"
          >
            <RefreshCw size={13} className={isSyncing ? 'animate-spin text-primary' : ''} />
            {isSyncing ? 'Sinxronlanmoqda...' : 'Sinxronlash'}
          </button>

          <button
            onClick={handleExportBackup}
            className="flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            title="Barcha maxsus kontentni JSON fayl sifatida yuklab olish"
          >
            <Download size={13} /> Zaxira olish
          </button>

          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            title="Oldingi JSON zaxirani tizimga qayta yuklash"
          >
            <Upload size={13} /> Zaxirani tiklash
          </button>
        </div>
      </header>

      <section className="rounded-2xl border border-primary/20 bg-primary/5 p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="text-sm font-bold text-foreground">Kontentni tez yuklash</h3>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Katta hajmdagi ma’lumot uchun tegishli bo‘limni tanlang, Bulk Import tugmasini bosing
              va preview orqali tekshirib nashr qiling.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveSubTab('lessons')}
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs font-semibold hover:border-primary/50"
            >
              Dars yuklash
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('kanji')}
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs font-semibold hover:border-primary/50"
            >
              Kanji import
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('grammar')}
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs font-semibold hover:border-primary/50"
            >
              Grammatika import
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('flashcards')}
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs font-semibold hover:border-primary/50"
            >
              Fleshkarta yuklash
            </button>
          </div>
        </div>
        <p className="mt-3 border-t border-primary/10 pt-3 text-[11px] text-muted-foreground">
          Tavsiya: avval <span className="font-semibold text-foreground">Draft</span> sifatida
          yuklang, keyin <span className="font-semibold text-foreground">Review</span> va
          <span className="font-semibold text-foreground"> Published</span> holatiga o‘tkazing.
        </p>
      </section>

      {/* Sub-tabs Navigation */}
      <nav
        aria-label="Kontent turlari"
        role="tablist"
        className="scrollbar-hide flex items-center gap-1 overflow-x-auto border-b border-border"
      >
        {[
          { id: 'kanji', label: 'Kanji', count: customKanjiList.length, icon: Languages },
          { id: 'grammar', label: 'Grammatika', count: customGrammarList.length, icon: Sparkles },
          { id: 'lessons', label: 'Kitob & Darslar', icon: GraduationCap },
          { id: 'dokkai', label: 'O‘qish', count: customDokkaiList.length, icon: BookOpen },
          { id: 'quiz', label: 'Testlar', count: customQuizList.length, icon: ListChecks },
          { id: 'choukai', label: 'Tinglash', icon: Headphones },
          { id: 'flashcards', label: 'Fleshkartalar', icon: Layers },
          { id: 'scenarios', label: 'Ssenariylar', icon: MessageSquare },
          { id: 'history', label: 'Import tarixi', icon: RefreshCw },
        ].map(({ id, label, count, icon: Icon }) => {
          const tabId = id as ContentTab;
          const isActive = activeSubTab === tabId;

          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveSubTab(tabId)}
              className={`relative flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/50 ${
                isActive
                  ? 'text-foreground after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:bg-primary'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icon aria-hidden="true" size={14} />
              <span>{label}</span>
              {typeof count === 'number' && (
                <span className="text-[10px] tabular-nums text-muted-foreground">{count}</span>
              )}
            </button>
          );
        })}
      </nav>

      {/* ==================== 1. KANJI TAB ==================== */}
      {activeSubTab === 'kanji' && (
        <div className="space-y-6">
          {/* Sub-bar for Add Options */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs font-medium text-muted-foreground">
              Kiritilgan har bir Kanji darhol talabalarning{' '}
              <span className="font-bold text-foreground">/jlpt</span> sahifasida eng yuqorida paydo
              bo‘ladi.
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowBulkKanjiModal(true)}
                className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-amber-500/20 bg-amber-500/10 px-3.5 py-1.5 text-xs font-bold text-amber-500 transition-colors hover:bg-amber-500/20"
              >
                <Upload size={14} /> ⚡ Ommaviy Import (Bulk Add)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Create Single Kanji Form */}
            <div className="rounded-2xl border border-border bg-card p-5 shadow-xs lg:col-span-5">
              <h3 className="flex items-center gap-2 text-sm font-bold text-foreground">
                <Plus size={16} className="text-primary" /> Bittalab Kanji Qo‘shish
              </h3>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Faqat <span className="font-semibold text-foreground">Kanji</span> va
                <span className="font-semibold text-foreground"> ma’no</span> majburiy. Qolgan
                maydonlar ixtiyoriy.
              </p>
              <form onSubmit={handleSaveKanji} className="mt-4 space-y-3.5 text-xs">
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-1">
                    <label className="block font-medium text-muted-foreground">Kanji *</label>
                    <input
                      type="text"
                      maxLength={4}
                      value={kanjiForm.kanji}
                      onChange={(e) => setKanjiForm({ ...kanjiForm, kanji: e.target.value })}
                      placeholder="櫻"
                      className="focus:outline-hidden mt-1 w-full rounded-xl border border-border bg-background p-2.5 text-center text-xl font-black text-foreground focus:border-primary"
                      required
                    />
                  </div>
                  <div className="col-span-1">
                    <label className="block font-medium text-muted-foreground">Daraja</label>
                    <select
                      value={kanjiForm.level}
                      onChange={(e) => setKanjiForm({ ...kanjiForm, level: e.target.value as any })}
                      className="focus:outline-hidden mt-1 w-full rounded-xl border border-border bg-background p-2.5 font-bold text-foreground focus:border-primary"
                    >
                      <option value="N5">JLPT N5</option>
                      <option value="N4">JLPT N4</option>
                      <option value="N3">JLPT N3</option>
                      <option value="N2">JLPT N2</option>
                      <option value="N1">JLPT N1</option>
                    </select>
                  </div>
                  <div className="col-span-1">
                    <label className="block font-medium text-muted-foreground">Chiziqlar</label>
                    <input
                      type="number"
                      min={1}
                      max={40}
                      value={kanjiForm.strokeCount}
                      onChange={(e) =>
                        setKanjiForm({ ...kanjiForm, strokeCount: Number(e.target.value) })
                      }
                      className="focus:outline-hidden mt-1 w-full rounded-xl border border-border bg-background p-2.5 font-bold text-foreground focus:border-primary"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-medium text-muted-foreground">
                    O‘zbekcha Ma‘nosi *
                  </label>
                  <input
                    type="text"
                    value={kanjiForm.meaningUz}
                    onChange={(e) => setKanjiForm({ ...kanjiForm, meaningUz: e.target.value })}
                    placeholder="Olcha daraxti, Sakura"
                    className="focus:outline-hidden mt-1 w-full rounded-xl border border-border bg-background p-2.5 font-medium text-foreground focus:border-primary"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-muted-foreground">
                      Onyomi (Katakana)
                    </label>
                    <input
                      type="text"
                      value={kanjiForm.onyomi}
                      onChange={(e) => setKanjiForm({ ...kanjiForm, onyomi: e.target.value })}
                      placeholder="オウ"
                      className="focus:outline-hidden mt-1 w-full rounded-xl border border-border bg-background p-2 font-medium text-foreground focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-muted-foreground">
                      Kunyomi (Hiragana)
                    </label>
                    <input
                      type="text"
                      value={kanjiForm.kunyomi}
                      onChange={(e) => setKanjiForm({ ...kanjiForm, kunyomi: e.target.value })}
                      placeholder="さくら"
                      className="focus:outline-hidden mt-1 w-full rounded-xl border border-border bg-background p-2 font-medium text-foreground focus:border-primary"
                    />
                  </div>
                </div>

                {/* Example Word */}
                <div className="space-y-2 rounded-xl border border-border/80 bg-muted/20 p-3">
                  <span className="font-bold text-foreground">Misol So‘z (Ixtiyoriy)</span>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      placeholder="桜花"
                      value={kanjiForm.exampleWord}
                      onChange={(e) => setKanjiForm({ ...kanjiForm, exampleWord: e.target.value })}
                      className="focus:outline-hidden rounded-lg border border-border bg-background p-2 text-foreground"
                    />
                    <input
                      type="text"
                      placeholder="おうか"
                      value={kanjiForm.exampleReading}
                      onChange={(e) =>
                        setKanjiForm({ ...kanjiForm, exampleReading: e.target.value })
                      }
                      className="focus:outline-hidden rounded-lg border border-border bg-background p-2 text-foreground"
                    />
                    <input
                      type="text"
                      placeholder="Olcha guli"
                      value={kanjiForm.exampleMeaning}
                      onChange={(e) =>
                        setKanjiForm({ ...kanjiForm, exampleMeaning: e.target.value })
                      }
                      className="focus:outline-hidden rounded-lg border border-border bg-background p-2 text-foreground"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-primary py-2.5 font-bold text-primary-foreground transition-all hover:bg-primary/90"
                >
                  <Plus size={16} /> Kanjini Saqlash
                </button>
              </form>
            </div>

            {/* Kanji List and Search */}
            <div className="space-y-3 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3.5 top-3 text-muted-foreground" size={15} />
                  <input
                    type="text"
                    placeholder="Maxsus kanjilardan qidirish..."
                    value={kanjiSearch}
                    onChange={(e) => setKanjiSearch(e.target.value)}
                    className="focus:outline-hidden w-full rounded-xl border border-border bg-card py-2.5 pl-10 pr-4 text-xs font-medium text-foreground focus:border-primary"
                  />
                </div>
                <div className="flex items-center gap-1 rounded-xl border border-border bg-card p-1">
                  {(['ALL', 'draft', 'review', 'published'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setKanjiStatusFilter(st)}
                      className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                        kanjiStatusFilter === st
                          ? 'bg-primary text-primary-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {st === 'ALL'
                        ? 'Barchasi'
                        : st === 'draft'
                          ? '📝 Qoralama'
                          : st === 'review'
                            ? '🔍 Tekshiruv'
                            : '✅ Nashr'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="max-h-[580px] space-y-2.5 overflow-y-auto pr-1">
                {filteredKanji.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-border bg-muted/20 p-8 text-center text-xs text-muted-foreground">
                    Hozircha maxsus Kanji mavjud emas. Yuqoridagi formadan yoki ommaviy yuklashdan
                    foydalaning.
                  </div>
                ) : (
                  filteredKanji.map((item) => {
                    const status = item.status || 'published';
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3.5 transition-all hover:border-primary/40"
                      >
                        <div className="flex items-center gap-3">
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-2xl font-black text-primary">
                            {item.kanji}
                          </div>
                          <div className="space-y-0.5 text-xs">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-foreground">{item.meaningUz}</span>
                              <span className="rounded-md bg-primary/15 px-1.5 py-0.5 text-[10px] font-black text-primary">
                                {item.level}
                              </span>
                              <span className="font-mono text-[10px] text-muted-foreground">
                                {item.strokeCount} chiziq
                              </span>
                            </div>
                            <div className="text-[11px] text-muted-foreground">
                              On: <span className="text-foreground">{item.onyomi}</span> | Kun:{' '}
                              <span className="text-foreground">{item.kunyomi}</span>
                            </div>
                            {item.examples && item.examples.length > 0 && (
                              <div className="text-[10px] text-muted-foreground">
                                Misol: {item.examples[0].word} ({item.examples[0].reading}) —{' '}
                                {item.examples[0].meaning}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleTransitionStatus('kanji', item.id, status)}
                            className={`cursor-pointer rounded-lg border px-2 py-0.5 text-[10px] font-bold transition-colors ${
                              status === 'draft'
                                ? 'border-amber-500/20 bg-amber-500/10 text-amber-600 hover:bg-amber-500/20 dark:text-amber-400'
                                : status === 'review'
                                  ? 'border-blue-500/20 bg-blue-500/10 text-blue-600 hover:bg-blue-500/20 dark:text-blue-400'
                                  : 'border-emerald-500/20 bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20 dark:text-emerald-400'
                            }`}
                            title="Bosib holatni o'zgartirish (Draft -> Review -> Published)"
                          >
                            {status === 'draft'
                              ? '📝 Qoralama'
                              : status === 'review'
                                ? '🔍 Tekshiruvda'
                                : '✅ Nashr'}
                          </button>
                          <button
                            onClick={() => setEditingKanji({ ...item })}
                            className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                            title="Tahrirlash"
                          >
                            <Edit2 size={15} />
                          </button>
                          <button
                            onClick={() => handleDeleteKanji(item.id, item.kanji)}
                            className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-rose-500/10 hover:text-rose-500"
                            title="O‘chirish"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 2. GRAMMAR TAB ==================== */}
      {activeSubTab === 'grammar' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs font-medium text-muted-foreground">
              Kiritilgan har bir grammatik qolip darhol talabalarning{' '}
              <span className="font-bold text-foreground">/jlpt</span> sahifasida birinchi o‘rinda
              chiqadi.
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowBulkGrammarModal(true)}
                className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-amber-500/20 bg-amber-500/10 px-3.5 py-1.5 text-xs font-bold text-amber-500 transition-colors hover:bg-amber-500/20"
              >
                <Upload size={14} /> ⚡ Ommaviy Import (Bulk Add)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Create Single Grammar Form */}
            <div className="rounded-2xl border border-border bg-card p-5 shadow-xs lg:col-span-5">
              <h3 className="flex items-center gap-2 text-sm font-bold text-foreground">
                <Plus size={16} className="text-primary" /> Bittalab Grammatika Qo‘shish
              </h3>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Faqat <span className="font-semibold text-foreground">qolip nomi</span> va
                <span className="font-semibold text-foreground"> o‘zbekcha ma’no</span> yetarli.
                Formula va misolni keyin to‘ldirish mumkin.
              </p>
              <form onSubmit={handleSaveGrammar} className="mt-4 space-y-3.5 text-xs">
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label className="block font-medium text-muted-foreground">Qolip nomi *</label>
                    <input
                      type="text"
                      value={grammarForm.title}
                      onChange={(e) => setGrammarForm({ ...grammarForm, title: e.target.value })}
                      placeholder="〜てはいけない"
                      className="focus:outline-hidden mt-1 w-full rounded-xl border border-border bg-background p-2.5 font-bold text-foreground focus:border-primary"
                      required
                    />
                  </div>
                  <div className="col-span-1">
                    <label className="block font-medium text-muted-foreground">Daraja</label>
                    <select
                      value={grammarForm.level}
                      onChange={(e) =>
                        setGrammarForm({ ...grammarForm, level: e.target.value as any })
                      }
                      className="focus:outline-hidden mt-1 w-full rounded-xl border border-border bg-background p-2.5 font-bold text-foreground focus:border-primary"
                    >
                      <option value="N5">JLPT N5</option>
                      <option value="N4">JLPT N4</option>
                      <option value="N3">JLPT N3</option>
                      <option value="N2">JLPT N2</option>
                      <option value="N1">JLPT N1</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-medium text-muted-foreground">
                    O‘zbekcha Ma‘nosi *
                  </label>
                  <input
                    type="text"
                    value={grammarForm.meaningUz}
                    onChange={(e) => setGrammarForm({ ...grammarForm, meaningUz: e.target.value })}
                    placeholder="... qilish mumkin emas / taqiqlanadi"
                    className="focus:outline-hidden mt-1 w-full rounded-xl border border-border bg-background p-2.5 font-medium text-foreground focus:border-primary"
                    required
                  />
                </div>

                <div>
                  <label className="block font-medium text-muted-foreground">
                    Tuzilishi / Formula
                  </label>
                  <input
                    type="text"
                    value={grammarForm.structure}
                    onChange={(e) => setGrammarForm({ ...grammarForm, structure: e.target.value })}
                    placeholder="Fe'l [Te-shakli] + はいけない"
                    className="focus:outline-hidden mt-1 w-full rounded-xl border border-border bg-background p-2.5 font-medium text-foreground focus:border-primary"
                  />
                </div>

                {/* Example sentence */}
                <div className="space-y-2 rounded-xl border border-border/80 bg-muted/20 p-3">
                  <span className="font-bold text-foreground">Misol Gap (Ixtiyoriy)</span>
                  <input
                    type="text"
                    placeholder="Yaponcha gap: ここでタバコを吸ってはいけません。"
                    value={grammarForm.exampleJa}
                    onChange={(e) => setGrammarForm({ ...grammarForm, exampleJa: e.target.value })}
                    className="focus:outline-hidden w-full rounded-lg border border-border bg-background p-2 text-foreground"
                  />
                  <input
                    type="text"
                    placeholder="Tarjimasi: Bu yerda sigaret chekish mumkin emas."
                    value={grammarForm.exampleUz}
                    onChange={(e) => setGrammarForm({ ...grammarForm, exampleUz: e.target.value })}
                    className="focus:outline-hidden w-full rounded-lg border border-border bg-background p-2 text-foreground"
                  />
                </div>

                <button
                  type="submit"
                  className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-primary py-2.5 font-bold text-primary-foreground transition-all hover:bg-primary/90"
                >
                  <Plus size={16} /> Grammatikani Saqlash
                </button>
              </form>
            </div>

            {/* Grammar List */}
            <div className="space-y-3 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3.5 top-3 text-muted-foreground" size={15} />
                  <input
                    type="text"
                    placeholder="Maxsus grammatikadan qidirish..."
                    value={grammarSearch}
                    onChange={(e) => setGrammarSearch(e.target.value)}
                    className="focus:outline-hidden w-full rounded-xl border border-border bg-card py-2.5 pl-10 pr-4 text-xs font-medium text-foreground focus:border-primary"
                  />
                </div>
                <div className="flex items-center gap-1 rounded-xl border border-border bg-card p-1">
                  {(['ALL', 'draft', 'review', 'published'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setGrammarStatusFilter(st)}
                      className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                        grammarStatusFilter === st
                          ? 'bg-primary text-primary-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {st === 'ALL'
                        ? 'Barchasi'
                        : st === 'draft'
                          ? '📝 Qoralama'
                          : st === 'review'
                            ? '🔍 Tekshiruv'
                            : '✅ Nashr'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="max-h-[580px] space-y-2.5 overflow-y-auto pr-1">
                {filteredGrammar.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-border bg-muted/20 p-8 text-center text-xs text-muted-foreground">
                    Hozircha maxsus grammatika mavjud emas. Yuqoridagi formadan kiritishingiz
                    mumkin.
                  </div>
                ) : (
                  filteredGrammar.map((item) => {
                    const status = item.status || 'published';
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3.5 transition-all hover:border-primary/40"
                      >
                        <div className="space-y-1 text-xs">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-black text-foreground">{item.title}</span>
                            <span className="rounded-md bg-primary/15 px-1.5 py-0.5 text-[10px] font-black text-primary">
                              {item.level}
                            </span>
                          </div>
                          <div className="font-medium text-muted-foreground">{item.meaningUz}</div>
                          {item.structure && (
                            <div className="rounded-md bg-muted/60 px-2 py-0.5 font-mono text-[11px] text-foreground">
                              {item.structure}
                            </div>
                          )}
                          {item.examples && item.examples.length > 0 && (
                            <div className="text-[11px] italic text-muted-foreground">
                              “{item.examples[0].ja}” — {item.examples[0].uz}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleTransitionStatus('grammar', item.id, status)}
                            className={`cursor-pointer rounded-lg border px-2 py-0.5 text-[10px] font-bold transition-colors ${
                              status === 'draft'
                                ? 'border-amber-500/20 bg-amber-500/10 text-amber-600 hover:bg-amber-500/20 dark:text-amber-400'
                                : status === 'review'
                                  ? 'border-blue-500/20 bg-blue-500/10 text-blue-600 hover:bg-blue-500/20 dark:text-blue-400'
                                  : 'border-emerald-500/20 bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20 dark:text-emerald-400'
                            }`}
                            title="Bosib holatni o'zgartirish (Draft -> Review -> Published)"
                          >
                            {status === 'draft'
                              ? '📝 Qoralama'
                              : status === 'review'
                                ? '🔍 Tekshiruvda'
                                : '✅ Nashr'}
                          </button>
                          <button
                            onClick={() => setEditingGrammar({ ...item })}
                            className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                            title="Tahrirlash"
                          >
                            <Edit2 size={15} />
                          </button>
                          <button
                            onClick={() => handleDeleteGrammar(item.id, item.title)}
                            className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-rose-500/10 hover:text-rose-500"
                            title="O‘chirish"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 3. FLASHCARD BATCH TAB ==================== */}
      {activeSubTab === 'flashcards' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Subject selector card */}
          <div className="space-y-4 rounded-2xl border border-border bg-card p-5 lg:col-span-4">
            <h3 className="flex items-center gap-2 text-sm font-bold text-foreground">
              <Layers size={16} className="text-primary" /> To‘plamni Tanlang
            </h3>

            {!isCreatingNewSubject ? (
              <div className="space-y-3">
                <select
                  value={selectedSubjectId}
                  onChange={(e) => setSelectedSubjectId(e.target.value)}
                  className="focus:outline-hidden w-full rounded-xl border border-border bg-background p-2.5 text-xs font-bold text-foreground focus:border-primary"
                >
                  <option value="" disabled>
                    To‘plamni tanlang...
                  </option>
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => setIsCreatingNewSubject(true)}
                  className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-border bg-muted/40 py-2 text-xs font-bold text-foreground hover:bg-muted"
                >
                  <FolderPlus size={14} /> + Yangi To‘plam Ochish
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <input
                  type="text"
                  placeholder="Yangi to‘plam nomi (masalan: Minna No Nihongo 1-dars)..."
                  value={newSubjectName}
                  onChange={(e) => setNewSubjectName(e.target.value)}
                  className="focus:outline-hidden w-full rounded-xl border border-border bg-background p-2.5 text-xs font-bold text-foreground focus:border-primary"
                />
                <button
                  type="button"
                  onClick={() => setIsCreatingNewSubject(false)}
                  className="text-[11px] text-muted-foreground hover:underline"
                >
                  ← Mavjud to‘plamlardan tanlash
                </button>
              </div>
            )}

            {/* Single Card Mini Form */}
            <div className="space-y-3 border-t border-border pt-4">
              <span className="text-xs font-bold text-foreground">Yagona Karta Yaratish</span>
              <form onSubmit={handleAddSingleCard} className="space-y-2 text-xs">
                <input
                  type="text"
                  placeholder="Old tomoni (masalan: 食べる)"
                  value={singleFront}
                  onChange={(e) => setSingleFront(e.target.value)}
                  className="focus:outline-hidden w-full rounded-xl border border-border bg-background p-2 font-medium text-foreground focus:border-primary"
                  required
                />
                <input
                  type="text"
                  placeholder="Orqa tomoni (masalan: Yemoq)"
                  value={singleBack}
                  onChange={(e) => setSingleBack(e.target.value)}
                  className="focus:outline-hidden w-full rounded-xl border border-border bg-background p-2 font-medium text-foreground focus:border-primary"
                  required
                />
                <button
                  type="submit"
                  className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-primary py-2 font-bold text-primary-foreground hover:bg-primary/90"
                >
                  <Plus size={14} /> Kartani Qo‘shish
                </button>
              </form>
            </div>
          </div>

          {/* Bulk Import Card */}
          <div className="space-y-4 rounded-2xl border border-border bg-card p-5 lg:col-span-8">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold text-foreground">
                <CheckCircle2 size={16} className="text-emerald-500" /> ⚡ Ommaviy Lug‘at Qo‘shish
                (Bulk Add)
              </h3>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-muted-foreground">Ajratkich:</span>
                <select
                  value={bulkSeparator}
                  onChange={(e) => setBulkSeparator(e.target.value as any)}
                  className="focus:outline-hidden rounded-lg border border-border bg-background px-2 py-1 font-bold text-foreground"
                >
                  <option value="dash">Chiziqcha ( - )</option>
                  <option value="tab">Tab jadval ( \t )</option>
                  <option value="comma">Vergul ( , )</option>
                </select>
              </div>
            </div>

            <p className="text-xs text-muted-foreground">
              Har bir qatorda bittadan so‘z va uning tarjimasini kiriting. Masalan:
              <span className="mt-1 block font-mono font-semibold text-foreground">
                猫 - Mushuk
                <br />
                犬 - Kuchuk
                <br />
                食べる - Yemoq
              </span>
            </p>

            <div className="rounded-xl border border-border/80 bg-muted/30 p-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="text-xs font-bold text-foreground">CSV/JSON fayl yuklash</div>
                  <div className="text-[11px] text-muted-foreground">
                    Avval folder tanlang: tanlangan to‘plam yoki JLPT N5–N1.
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={uploadFolder}
                    onChange={(e) => setUploadFolder(e.target.value as any)}
                    className="focus:outline-hidden rounded-lg border border-border bg-background px-2 py-1.5 text-xs font-bold text-foreground"
                  >
                    <option value="selected">Tanlangan to‘plam</option>
                    <option value="N5">JLPT N5 folder</option>
                    <option value="N4">JLPT N4 folder</option>
                    <option value="N3">JLPT N3 folder</option>
                    <option value="N2">JLPT N2 folder</option>
                    <option value="N1">JLPT N1 folder</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => flashcardFileInputRef.current?.click()}
                    className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-600 transition-colors hover:bg-emerald-500/20 dark:text-emerald-400"
                  >
                    <Upload size={13} /> Fayl tanlash
                  </button>
                </div>
              </div>
            </div>

            <details className="rounded-xl border border-border/70 bg-background/60 p-3 text-xs">
              <summary className="cursor-pointer font-bold text-foreground">
                JSON/CSV format namunasini ko‘rish
              </summary>
              <div className="mt-3 space-y-3 text-muted-foreground">
                <div>
                  <div className="mb-1 font-semibold text-foreground">JSON (array)</div>
                  <pre className="overflow-x-auto rounded-lg border border-border bg-muted/30 p-2 text-[11px] leading-relaxed text-foreground">
                    {`[
  { "front": "食べる", "back": "Yemoq" },
  { "front": "飲む", "back": "Ichmoq" }
]`}
                  </pre>
                </div>

                <div>
                  <div className="mb-1 font-semibold text-foreground">JSON (cards wrapper)</div>
                  <pre className="overflow-x-auto rounded-lg border border-border bg-muted/30 p-2 text-[11px] leading-relaxed text-foreground">
                    {`{
  "cards": [
    { "front": "先生", "back": "O‘qituvchi" },
    { "front": "学生", "back": "Talaba" }
  ]
}`}
                  </pre>
                </div>

                <div>
                  <div className="mb-1 font-semibold text-foreground">CSV/TXT</div>
                  <pre className="overflow-x-auto rounded-lg border border-border bg-muted/30 p-2 text-[11px] leading-relaxed text-foreground">
                    {`猫 - Mushuk
犬 - Kuchuk
本, Kitob
学校\tMaktab`}
                  </pre>
                </div>
              </div>
            </details>

            <form onSubmit={handleAddBulkCards} className="space-y-3">
              <textarea
                rows={10}
                placeholder={`本 - Kitob\n先生 - O'qituvchi\n学生 - Talaba`}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                className="focus:outline-hidden w-full rounded-xl border border-border bg-background p-3 font-mono text-xs text-foreground focus:border-primary"
                required
              />

              <button
                type="submit"
                className="flex cursor-pointer items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-md transition-all hover:bg-emerald-500"
              >
                <CheckCircle2 size={15} /> Barchasini fleshkartaga aylantirish
              </button>
            </form>
          </div>

          {/* Preset Decks Studio Section */}
          <div className="space-y-4 rounded-2xl border border-border bg-card p-5 lg:col-span-12">
            <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-foreground">
                  <Layers size={16} className="text-primary" />
                  <span>Preset Fleshkard Deklar Studiyasi ({PRESET_DECKS.length} ta To‘plam)</span>
                </h3>
                <p className="text-[11px] text-muted-foreground">
                  JLPT 500 Mon, Minna no Nihongo, Kanji Master va boshqa rasmiy deklardagi
                  kartochkalarni ko‘ring va tahrirlang.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowFlashcardManagerModal(true)}
                className="flex items-center gap-1.5 rounded-xl border border-primary/30 bg-primary/10 px-3.5 py-2 text-xs font-bold text-primary hover:bg-primary/20"
              >
                <Sparkles size={14} /> Global Override & Cleaner Markazi
              </button>
            </div>

            {/* Preset Deck Picker */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
              <div className="sm:col-span-6">
                <label className="mb-1 block text-xs font-bold text-foreground">
                  Dekni Tanlang ({PRESET_DECKS.length} ta)
                </label>
                <select
                  value={selectedPresetDeckId}
                  onChange={(e) => setSelectedPresetDeckId(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background p-2.5 text-xs font-bold text-foreground focus:border-primary focus:outline-none"
                >
                  <option value="">Dekni tanlang...</option>
                  {PRESET_DECKS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.icon} {d.title} ({d.cardCount} ta karta, {d.level})
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-6">
                <label className="mb-1 block text-xs font-bold text-foreground">
                  Kartalardan Qidirish
                </label>
                <div className="relative">
                  <Search
                    size={14}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  />
                  <input
                    type="text"
                    placeholder="Iyeroglif, o‘qilishi yoki o‘zbekcha tarjimadan qidirish..."
                    value={presetCardSearch}
                    onChange={(e) => setPresetCardSearch(e.target.value)}
                    disabled={!selectedPresetDeckId}
                    className="w-full rounded-xl border border-border bg-background py-2 pl-8 pr-3 text-xs text-foreground focus:border-primary focus:outline-none disabled:opacity-50"
                  />
                </div>
              </div>
            </div>

            {/* Deck Cards List */}
            {selectedPresetDeckId && (
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    Jami yuklangan: {presetDeckCards.length} ta karta{' '}
                    {presetCardSearch &&
                      `(filtrlangan: ${
                        presetDeckCards.filter(
                          (c) =>
                            c.front.toLowerCase().includes(presetCardSearch.toLowerCase()) ||
                            c.back.toLowerCase().includes(presetCardSearch.toLowerCase()) ||
                            (c.phonetic &&
                              c.phonetic.toLowerCase().includes(presetCardSearch.toLowerCase())),
                        ).length
                      } ta)`}
                  </span>
                  {isLoadingPresetCards && (
                    <span className="flex items-center gap-1 text-primary">
                      <RefreshCw size={12} className="animate-spin" /> Yuklanmoqda...
                    </span>
                  )}
                </div>

                <div className="grid max-h-[480px] grid-cols-1 gap-2.5 overflow-y-auto pr-1 md:grid-cols-2 lg:grid-cols-3">
                  {presetDeckCards
                    .filter((c) => {
                      if (!presetCardSearch.trim()) return true;
                      const q = presetCardSearch.toLowerCase();
                      return (
                        c.front.toLowerCase().includes(q) ||
                        c.back.toLowerCase().includes(q) ||
                        (c.phonetic && c.phonetic.toLowerCase().includes(q))
                      );
                    })
                    .map((card, idx) => (
                      <div
                        key={idx}
                        className="flex flex-col justify-between rounded-xl border border-border bg-background p-3 hover:border-primary/40"
                      >
                        <div className="space-y-1">
                          <div className="flex items-start justify-between gap-1">
                            <span className="text-base font-bold text-foreground">
                              {card.front}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleEditPresetCardClick(card)}
                              className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                              title="Kartani tahrirlash"
                            >
                              <Edit2 size={13} />
                            </button>
                          </div>
                          {card.phonetic && (
                            <span className="block text-[11px] font-medium text-primary">
                              {card.phonetic}
                            </span>
                          )}
                          <p className="line-clamp-2 text-xs text-muted-foreground">{card.back}</p>
                        </div>
                        {card.example && (
                          <div className="mt-2 border-t border-border/40 pt-1.5 text-[10px] text-muted-foreground">
                            {card.example}
                          </div>
                        )}
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== LESSONS & CURRICULUM TAB ==================== */}
      {activeSubTab === 'lessons' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-foreground">
                📚 Darsliklar & Kurrikulum Boshqaruvi
              </h3>
              <p className="text-xs text-muted-foreground">
                Asosiy o‘quv darsliklari (Minna no Nihongo 1 & 2, JLPT N3, N2, N1) va strukturaviy
                darslar banki.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowCurriculumQualityModal(true)}
                className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-500/20 bg-rose-500/10 px-3.5 py-1.5 text-xs font-bold text-rose-600 transition-colors hover:bg-rose-500/20 dark:text-rose-400"
              >
                <Sparkles size={14} /> 🛡️ Sifat & Audit Navbati
              </button>
              <button
                onClick={() => setShowAddLessonModal(true)}
                className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-primary px-3.5 py-1.5 text-xs font-bold text-primary-foreground shadow-xs transition-all hover:bg-primary/90"
              >
                <Plus size={14} /> Yangi Dars Qo‘shish
              </button>
            </div>
          </div>

          {/* Canonical Books Overview Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[
              {
                title: 'Minna no Nihongo 1',
                level: 'N5',
                lessonsCount: 25,
                unitDesc: '1-25 darslar (Boshlang‘ich)',
                color:
                  'from-emerald-500/20 to-emerald-500/5 border-emerald-500/30 text-emerald-600 dark:text-emerald-400',
              },
              {
                title: 'Minna no Nihongo 2',
                level: 'N4',
                lessonsCount: 25,
                unitDesc: '26-50 darslar (O‘rta-boshlang‘ich)',
                color:
                  'from-cyan-500/20 to-cyan-500/5 border-cyan-500/30 text-cyan-600 dark:text-cyan-400',
              },
              {
                title: 'JLPT N3 Mastery',
                level: 'N3',
                lessonsCount: 30,
                unitDesc: 'Unit 1-6 (O‘rta daraja)',
                color:
                  'from-blue-500/20 to-blue-500/5 border-blue-500/30 text-blue-600 dark:text-blue-400',
              },
              {
                title: 'JLPT N2 Advanced',
                level: 'N2',
                lessonsCount: 30,
                unitDesc: 'Unit 1-6 (Biznes & Gazeta)',
                color:
                  'from-purple-500/20 to-purple-500/5 border-purple-500/30 text-purple-600 dark:text-purple-400',
              },
              {
                title: 'JLPT N1 Academic',
                level: 'N1',
                lessonsCount: 30,
                unitDesc: 'Unit 1-6 (Ilmiy & Publisistika)',
                color:
                  'from-rose-500/20 to-rose-500/5 border-rose-500/30 text-rose-600 dark:text-rose-400',
              },
            ].map((book) => (
              <div
                key={book.title}
                onClick={() => setSelectedBookLevel(book.level as any)}
                className={`cursor-pointer rounded-2xl border bg-gradient-to-b p-4 transition-all hover:scale-[1.02] hover:shadow-md ${book.color} ${
                  selectedBookLevel === book.level
                    ? 'ring-2 ring-primary ring-offset-2 ring-offset-background'
                    : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-md bg-background/80 px-2 py-0.5 text-[10px] font-black uppercase">
                    {book.level}
                  </span>
                  <span className="text-[11px] font-bold text-foreground">
                    {book.lessonsCount} ta dars
                  </span>
                </div>
                <h4 className="mt-2 text-sm font-black text-foreground">{book.title}</h4>
                <p className="mt-1 text-[11px] text-muted-foreground">{book.unitDesc}</p>
                <div className="mt-3 flex items-center justify-between text-[10px] font-bold">
                  <span className="text-emerald-500">🟢 Nashr etilgan</span>
                  <span className="underline">Darslarni ko‘rish →</span>
                </div>
              </div>
            ))}
          </div>

          {/* Level Filter Pills & Search */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-y border-border py-3">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-muted-foreground">Daraja:</span>
              {(['ALL', 'N5', 'N4', 'N3', 'N2', 'N1'] as const).map((lvl) => (
                <button
                  key={lvl}
                  onClick={() => setSelectedBookLevel(lvl)}
                  className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                    selectedBookLevel === lvl
                      ? 'bg-primary text-primary-foreground shadow-xs'
                      : 'border border-border bg-card text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {lvl === 'ALL' ? 'Barcha Darajalar' : lvl}
                </button>
              ))}
            </div>

            <div className="text-xs text-muted-foreground">
              Jami:{' '}
              <strong className="text-foreground">
                {ALL_JAPANESE_LESSONS.length} ta kanonik + {customLessons.length} ta yangi dars
              </strong>
            </div>
          </div>

          {/* Database-backed custom lessons */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h4 className="text-xs font-black uppercase tracking-wide text-foreground">
                Admin orqali yaratilgan darslar
              </h4>
              {lessonsLoading && (
                <span className="text-[11px] font-medium text-muted-foreground">Yuklanmoqda…</span>
              )}
            </div>
            {!lessonsLoading && visibleCustomLessons.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-muted/30 p-5 text-center text-xs text-muted-foreground">
                Bu darajada admin yaratgan dars hali yo‘q.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {visibleCustomLessons.map((lesson) => (
                  <div
                    key={lesson.id}
                    data-testid={`custom-lesson-${lesson.id}`}
                    className="rounded-2xl border border-primary/30 bg-primary/5 p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-black text-primary">
                        {lesson.level} • Dars {lesson.lesson_number}
                      </span>
                      <span className="rounded-full border border-border bg-background px-2 py-0.5 text-[10px] font-bold text-foreground">
                        {lesson.status === 'draft'
                          ? '📝 Qoralama'
                          : lesson.status === 'review'
                            ? '🔍 Tekshiruvda'
                            : '✅ Nashr etilgan'}
                      </span>
                    </div>
                    <h4 className="mt-2 text-sm font-bold text-foreground">{lesson.title}</h4>
                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                      {lesson.description || 'Tavsif kiritilmagan.'}
                    </p>
                    <div className="mt-3 flex items-center justify-between border-t border-border/50 pt-2 text-[11px] text-muted-foreground">
                      <span>{lesson.book}</span>
                      <span>⏱ {lesson.estimated_minutes} daqiqa</span>
                    </div>
                    <div className="mt-3 grid grid-cols-[1fr_auto_auto_auto] gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        className="flex-1 gap-1.5 text-xs"
                        onClick={() => setEditingLesson(lesson)}
                      >
                        <Edit2 size={14} /> Kontent va testlar
                      </Button>
                      {lesson.status === 'published' && (
                        <Button
                          type="button"
                          variant="secondary"
                          aria-label={`${lesson.title} darsini foydalanuvchi ko‘rinishida ochish`}
                          className="px-3"
                          onClick={() => navigate(`/lesson/${lesson.lesson_key}`)}
                        >
                          <Eye size={14} />
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="secondary"
                        aria-label={`${lesson.title} darsidan nusxa yaratish`}
                        className="px-3"
                        onClick={() => void handleDuplicateLesson(lesson)}
                      >
                        <Copy size={14} />
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        aria-label={`${lesson.title} darsini o‘chirish`}
                        className="px-3 text-destructive"
                        onClick={() => void handleDeleteLesson(lesson)}
                      >
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Real canonical lessons grid */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {canonicalLessons.map((lesson) => {
              const currentLvl = lesson.level;
              const lessonNum = lesson.lessonNumber;
              const bookTitle =
                currentLvl === 'N5'
                  ? 'Minna no Nihongo 1'
                  : currentLvl === 'N4'
                    ? 'Minna no Nihongo 2'
                    : currentLvl === 'N3'
                      ? 'JLPT N3 Master'
                      : currentLvl === 'N2'
                        ? 'JLPT N2 Advanced'
                        : 'JLPT N1 Academic';

              return (
                <div
                  key={lesson.id}
                  className="rounded-2xl border border-border bg-card p-4 transition-all hover:border-primary/40 hover:shadow-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-black text-primary">
                      {currentLvl} • Dars {lessonNum}
                    </span>
                    <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                      ✅ Nashr etilgan
                    </span>
                  </div>

                  <h4 className="mt-2 text-sm font-bold text-foreground">{lesson.title}</h4>

                  <p className="mt-1 text-xs text-muted-foreground">
                    Kitob: <span className="font-semibold text-foreground">{bookTitle}</span>
                  </p>

                  <div className="mt-3 flex items-center justify-between border-t border-border/40 pt-2 text-[11px] text-muted-foreground">
                    <span>⏱ {lesson.estimatedDurationMinutes} daqiqa</span>
                    <span>{lesson.steps.length} ta bosqich</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== DOKKAI TAB ==================== */}
      {activeSubTab === 'dokkai' && <AdminDokkaiManager />}

      {/* ==================== 4. QUIZ TAB ==================== */}
      {activeSubTab === 'quiz' && <AdminQuizManager />}

      {/* ==================== 5. CHOUKAI TAB ==================== */}
      {activeSubTab === 'choukai' && <AdminChoukaiManager />}

      {/* ==================== 6. SCENARIOS TAB ==================== */}
      {activeSubTab === 'scenarios' && <AdminScenarioManager />}

      {activeSubTab === 'history' && (
        <section className="rounded-2xl border border-border bg-card p-4 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-foreground">Import tarixi</h2>
              <p className="text-xs text-muted-foreground">
                Admin importlari bo‘yicha audit yozuvlari.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadImportHistory()}
              disabled={historyLoading}
            >
              <RefreshCw size={14} className={historyLoading ? 'animate-spin' : ''} /> Yangilash
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead className="border-b border-border text-muted-foreground">
                <tr>
                  <th className="px-2 py-2">Kontent</th>
                  <th className="px-2 py-2">Vaqt</th>
                  <th className="px-2 py-2">Qo‘shildi</th>
                  <th className="px-2 py-2">Yangilandi</th>
                  <th className="px-2 py-2">Xato</th>
                  <th className="px-2 py-2">Admin ID</th>
                </tr>
              </thead>
              <tbody>
                {importHistory.map((entry) => (
                  <tr key={entry.id} className="border-b border-border/50">
                    <td className="px-2 py-2 font-semibold">{entry.content_type}</td>
                    <td className="px-2 py-2">{new Date(entry.created_at).toLocaleString()}</td>
                    <td className="px-2 py-2 text-emerald-600">{entry.added_count}</td>
                    <td className="px-2 py-2 text-blue-600">{entry.updated_count}</td>
                    <td className="px-2 py-2 text-red-600">{entry.failed_count}</td>
                    <td className="max-w-[220px] truncate px-2 py-2 font-mono">
                      {entry.created_by}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!historyLoading && importHistory.length === 0 && (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Hali import yozuvlari yo‘q.
              </p>
            )}
          </div>
        </section>
      )}

      {/* ==================== MODALS ==================== */}

      {/* 1. Edit Kanji Modal */}
      {editingKanji && (
        <div
          className="backdrop-blur-xs fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setEditingKanji(null)}
        >
          <div
            className="w-full max-w-lg space-y-4 rounded-2xl border border-border bg-card p-6 shadow-2xl duration-200 animate-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="flex items-center gap-2 text-base font-bold text-foreground">
                <Edit2 size={16} className="text-primary" /> Kanjini Tahrirlash: 『
                {editingKanji.kanji}』
              </h3>
              <button
                onClick={() => setEditingKanji(null)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleUpdateKanji} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-muted-foreground">Kanji</label>
                  <input
                    type="text"
                    value={editingKanji.kanji}
                    onChange={(e) => setEditingKanji({ ...editingKanji, kanji: e.target.value })}
                    className="focus:outline-hidden mt-1 w-full rounded-xl border border-border bg-background p-2.5 text-center text-xl font-black text-foreground focus:border-primary"
                    required
                  />
                </div>
                <div>
                  <label className="block font-medium text-muted-foreground">Daraja</label>
                  <select
                    value={editingKanji.level}
                    onChange={(e) =>
                      setEditingKanji({ ...editingKanji, level: e.target.value as any })
                    }
                    className="focus:outline-hidden mt-1 w-full rounded-xl border border-border bg-background p-2.5 font-bold text-foreground focus:border-primary"
                  >
                    <option value="N5">N5</option>
                    <option value="N4">N4</option>
                    <option value="N3">N3</option>
                    <option value="N2">N2</option>
                    <option value="N1">N1</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-muted-foreground">Chiziqlar</label>
                  <input
                    type="number"
                    value={editingKanji.strokeCount}
                    onChange={(e) =>
                      setEditingKanji({ ...editingKanji, strokeCount: Number(e.target.value) })
                    }
                    className="focus:outline-hidden mt-1 w-full rounded-xl border border-border bg-background p-2.5 font-bold text-foreground focus:border-primary"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-muted-foreground">O‘zbekcha Ma‘nosi</label>
                <input
                  type="text"
                  value={editingKanji.meaningUz}
                  onChange={(e) => setEditingKanji({ ...editingKanji, meaningUz: e.target.value })}
                  className="focus:outline-hidden mt-1 w-full rounded-xl border border-border bg-background p-2.5 font-medium text-foreground focus:border-primary"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-muted-foreground">Onyomi</label>
                  <input
                    type="text"
                    value={editingKanji.onyomi}
                    onChange={(e) => setEditingKanji({ ...editingKanji, onyomi: e.target.value })}
                    className="focus:outline-hidden mt-1 w-full rounded-xl border border-border bg-background p-2 font-medium text-foreground focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block font-medium text-muted-foreground">Kunyomi</label>
                  <input
                    type="text"
                    value={editingKanji.kunyomi}
                    onChange={(e) => setEditingKanji({ ...editingKanji, kunyomi: e.target.value })}
                    className="focus:outline-hidden mt-1 w-full rounded-xl border border-border bg-background p-2 font-medium text-foreground focus:border-primary"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-border pt-3">
                <button
                  type="button"
                  onClick={() => setEditingKanji(null)}
                  className="rounded-xl border border-border px-4 py-2 font-bold text-foreground hover:bg-muted"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-primary px-5 py-2 font-bold text-primary-foreground hover:bg-primary/90"
                >
                  O‘zgarishlarni Saqlash
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. Edit Grammar Modal */}
      {editingGrammar && (
        <div
          className="backdrop-blur-xs fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setEditingGrammar(null)}
        >
          <div
            className="w-full max-w-lg space-y-4 rounded-2xl border border-border bg-card p-6 shadow-2xl duration-200 animate-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="flex items-center gap-2 text-base font-bold text-foreground">
                <Edit2 size={16} className="text-primary" /> Grammatikani Tahrirlash: 『
                {editingGrammar.title}』
              </h3>
              <button
                onClick={() => setEditingGrammar(null)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleUpdateGrammar} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block font-medium text-muted-foreground">Qolip nomi</label>
                  <input
                    type="text"
                    value={editingGrammar.title}
                    onChange={(e) =>
                      setEditingGrammar({ ...editingGrammar, title: e.target.value })
                    }
                    className="focus:outline-hidden mt-1 w-full rounded-xl border border-border bg-background p-2.5 font-bold text-foreground focus:border-primary"
                    required
                  />
                </div>
                <div className="col-span-1">
                  <label className="block font-medium text-muted-foreground">Daraja</label>
                  <select
                    value={editingGrammar.level}
                    onChange={(e) =>
                      setEditingGrammar({ ...editingGrammar, level: e.target.value as any })
                    }
                    className="focus:outline-hidden mt-1 w-full rounded-xl border border-border bg-background p-2.5 font-bold text-foreground focus:border-primary"
                  >
                    <option value="N5">N5</option>
                    <option value="N4">N4</option>
                    <option value="N3">N3</option>
                    <option value="N2">N2</option>
                    <option value="N1">N1</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-medium text-muted-foreground">O‘zbekcha Ma‘nosi</label>
                <input
                  type="text"
                  value={editingGrammar.meaningUz}
                  onChange={(e) =>
                    setEditingGrammar({ ...editingGrammar, meaningUz: e.target.value })
                  }
                  className="focus:outline-hidden mt-1 w-full rounded-xl border border-border bg-background p-2.5 font-medium text-foreground focus:border-primary"
                  required
                />
              </div>

              <div>
                <label className="block font-medium text-muted-foreground">
                  Tuzilishi / Formula
                </label>
                <input
                  type="text"
                  value={editingGrammar.structure}
                  onChange={(e) =>
                    setEditingGrammar({ ...editingGrammar, structure: e.target.value })
                  }
                  className="focus:outline-hidden mt-1 w-full rounded-xl border border-border bg-background p-2.5 font-medium text-foreground focus:border-primary"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-border pt-3">
                <button
                  type="button"
                  onClick={() => setEditingGrammar(null)}
                  className="rounded-xl border border-border px-4 py-2 font-bold text-foreground hover:bg-muted"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-primary px-5 py-2 font-bold text-primary-foreground hover:bg-primary/90"
                >
                  O‘zgarishlarni Saqlash
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3. Bulk Kanji Importer Modal */}
      {showBulkKanjiModal && (
        <div
          className="backdrop-blur-xs fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setShowBulkKanjiModal(false)}
        >
          <div
            className="w-full max-w-2xl space-y-4 rounded-2xl border border-border bg-card p-6 shadow-2xl duration-200 animate-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="flex items-center gap-2 text-base font-bold text-foreground">
                <Upload size={16} className="text-amber-500" /> Kanji Ommaviy Import (Bulk Add)
              </h3>
              <button
                onClick={() => setShowBulkKanjiModal(false)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between text-muted-foreground">
                <span>
                  Format:{' '}
                  <code className="font-mono font-bold text-foreground">
                    Kanji | Daraja | Onyomi | Kunyomi | Ma‘nosi | Chiziqlar
                  </code>{' '}
                  yoki JSON
                </span>
              </div>
              <textarea
                rows={7}
                placeholder={`桜 | N3 | オウ | さくら | Olcha daraxti guli | 10\n川 | N5 | セン | かわ | Daryo | 3\n月 - Oy`}
                value={bulkKanjiText}
                onChange={(e) => setBulkKanjiText(e.target.value)}
                className="focus:outline-hidden w-full rounded-xl border border-border bg-background p-3 font-mono text-xs text-foreground focus:border-primary"
              />
            </div>

            {/* Live Preview Bar */}
            <div className="flex items-center justify-between rounded-xl bg-muted/40 p-3 text-xs">
              <span className="text-muted-foreground">
                Aniqlangan kanjilar soni:{' '}
                <strong className="text-foreground">{parsedBulkKanji.length} ta</strong>
              </span>
              {parsedBulkKanji.length > 0 && (
                <div className="flex max-w-xs items-center gap-1.5 overflow-x-auto">
                  {parsedBulkKanji.slice(0, 8).map((k, idx) => (
                    <span
                      key={idx}
                      className="rounded-md border border-border bg-card px-2 py-0.5 font-black text-primary"
                    >
                      {k.kanji}
                    </span>
                  ))}
                  {parsedBulkKanji.length > 8 && (
                    <span className="text-[10px] text-muted-foreground">
                      +{parsedBulkKanji.length - 8}
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-border pt-2">
              <button
                type="button"
                onClick={() => setShowBulkKanjiModal(false)}
                className="rounded-xl border border-border px-4 py-2 text-xs font-bold text-foreground hover:bg-muted"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                onClick={handlePreValidateBulkKanji}
                disabled={parsedBulkKanji.length === 0}
                className="rounded-xl bg-primary px-5 py-2 text-xs font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                ⚡ Tekshirish & Yuklash ({parsedBulkKanji.length})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Bulk Grammar Importer Modal */}
      {showBulkGrammarModal && (
        <div
          className="backdrop-blur-xs fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setShowBulkGrammarModal(false)}
        >
          <div
            className="w-full max-w-2xl space-y-4 rounded-2xl border border-border bg-card p-6 shadow-2xl duration-200 animate-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="flex items-center gap-2 text-base font-bold text-foreground">
                <Upload size={16} className="text-amber-500" /> Grammatika Ommaviy Import (Bulk Add)
              </h3>
              <button
                onClick={() => setShowBulkGrammarModal(false)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between text-muted-foreground">
                <span>
                  Format:{' '}
                  <code className="font-mono font-bold text-foreground">
                    Qolip | Daraja | Romaji | Formula | Ma‘nosi
                  </code>{' '}
                  yoki JSON
                </span>
              </div>
              <textarea
                rows={7}
                placeholder={`〜わけにはいかない | N2 | wake ni wa ikanai | V-ru + わけにはいかない | ... qilib bo'lmaydi\n〜ことにする | N3 | koto ni suru | V-ru + ことにする | ... qilishga qaror qilmoq`}
                value={bulkGrammarText}
                onChange={(e) => setBulkGrammarText(e.target.value)}
                className="focus:outline-hidden w-full rounded-xl border border-border bg-background p-3 font-mono text-xs text-foreground focus:border-primary"
              />
            </div>

            {/* Live Preview Bar */}
            <div className="flex items-center justify-between rounded-xl bg-muted/40 p-3 text-xs">
              <span className="text-muted-foreground">
                Aniqlangan qoliplar soni:{' '}
                <strong className="text-foreground">{parsedBulkGrammar.length} ta</strong>
              </span>
              {parsedBulkGrammar.length > 0 && (
                <div className="flex max-w-xs items-center gap-1.5 overflow-x-auto">
                  {parsedBulkGrammar.slice(0, 3).map((g, idx) => (
                    <span
                      key={idx}
                      className="rounded-md border border-border bg-card px-2 py-0.5 text-[11px] font-bold text-primary"
                    >
                      {g.title}
                    </span>
                  ))}
                  {parsedBulkGrammar.length > 3 && (
                    <span className="text-[10px] text-muted-foreground">
                      +{parsedBulkGrammar.length - 3}
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-border pt-2">
              <button
                type="button"
                onClick={() => setShowBulkGrammarModal(false)}
                className="rounded-xl border border-border px-4 py-2 text-xs font-bold text-foreground hover:bg-muted"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                onClick={handlePreValidateBulkGrammar}
                disabled={parsedBulkGrammar.length === 0}
                className="rounded-xl bg-primary px-5 py-2 text-xs font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                ⚡ Tekshirish & Yuklash ({parsedBulkGrammar.length})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. Pre-flight Import Validator & Duplicate Inspection Modal */}
      <AdminImportValidatorModal
        isOpen={showValidatorModal}
        onClose={() => {
          setShowValidatorModal(false);
          setValidatorReport(null);
        }}
        report={validatorReport}
        onConfirmImport={handleConfirmImport}
        isImporting={isExecutingImport}
      />

      {/* 6. Curriculum Quality Queue Modal */}
      {showCurriculumQualityModal && (
        <div
          className="backdrop-blur-xs fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setShowCurriculumQualityModal(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-5xl space-y-4 overflow-y-auto rounded-3xl border border-border bg-card p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="flex items-center gap-2 text-base font-bold text-foreground">
                <Sparkles size={18} className="text-primary" /> Kurrikulum Audit & Sifat Navbati
                (Quality Queue)
              </h3>
              <button
                onClick={() => setShowCurriculumQualityModal(false)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
              >
                <X size={18} />
              </button>
            </div>
            <CurriculumQualityQueue />
          </div>
        </div>
      )}

      {/* 7. Add New Lesson Modal */}
      {showAddLessonModal && (
        <div
          className="backdrop-blur-xs fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setShowAddLessonModal(false)}
        >
          <div
            className="w-full max-w-lg space-y-4 rounded-3xl border border-border bg-card p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="flex items-center gap-2 text-base font-bold text-foreground">
                <Plus size={18} className="text-primary" /> Yangi Dars Qo‘shish
              </h3>
              <button
                onClick={() => setShowAddLessonModal(false)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateLesson} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-foreground">Dars Sarlavhasi (Mavzu)</label>
                <input
                  type="text"
                  required
                  placeholder="Masalan: 1-dars: Oila a'zolari va kasblar"
                  value={lessonForm.title}
                  onChange={(e) => setLessonForm({ ...lessonForm, title: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-border bg-background p-2.5 font-medium text-foreground focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-foreground">Kitob / Kurs</label>
                  <select
                    value={lessonForm.book}
                    onChange={(e) => setLessonForm({ ...lessonForm, book: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-border bg-background p-2.5 text-foreground"
                  >
                    <option value="Minna no Nihongo 1">Minna no Nihongo 1</option>
                    <option value="Minna no Nihongo 2">Minna no Nihongo 2</option>
                    <option value="JLPT N3 Mastery">JLPT N3 Mastery</option>
                    <option value="JLPT N2 Advanced">JLPT N2 Advanced</option>
                    <option value="JLPT N1 Academic">JLPT N1 Academic</option>
                    <option value="Maxsus Kurs">Maxsus Kurs</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-foreground">JLPT Darajasi</label>
                  <select
                    value={lessonForm.level}
                    onChange={(e) => setLessonForm({ ...lessonForm, level: e.target.value as any })}
                    className="mt-1 w-full rounded-xl border border-border bg-background p-2.5 text-foreground"
                  >
                    <option value="N5">N5</option>
                    <option value="N4">N4</option>
                    <option value="N3">N3</option>
                    <option value="N2">N2</option>
                    <option value="N1">N1</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-foreground">Unit / Bob</label>
                  <input
                    type="text"
                    placeholder="Unit 1"
                    value={lessonForm.unit}
                    onChange={(e) => setLessonForm({ ...lessonForm, unit: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-border bg-background p-2.5 text-foreground"
                  />
                </div>
                <div>
                  <label className="block font-bold text-foreground">Boshlang‘ich Holat</label>
                  <select
                    value={lessonForm.status}
                    onChange={(e) =>
                      setLessonForm({ ...lessonForm, status: e.target.value as any })
                    }
                    className="mt-1 w-full rounded-xl border border-border bg-background p-2.5 font-bold text-foreground"
                  >
                    <option value="draft">📝 Qoralama (Draft)</option>
                    <option value="review">🔍 Tekshiruvda (Review)</option>
                  </select>
                  <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">
                    Dars bosqichlari kiritilmaguncha to‘g‘ridan-to‘g‘ri nashr etilmaydi.
                  </p>
                </div>
              </div>

              <div>
                <label className="block font-bold text-foreground">
                  Qisqacha Tavsif & Maqsadlar
                </label>
                <textarea
                  rows={3}
                  placeholder="Ushbu darsda o'rganiladigan asosiy grammatika va dialoglar..."
                  value={lessonForm.description}
                  onChange={(e) => setLessonForm({ ...lessonForm, description: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-border bg-background p-2.5 text-foreground"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-border pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddLessonModal(false)}
                  className="rounded-xl border border-border px-4 py-2 text-xs font-bold text-foreground hover:bg-muted"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={isCreatingLesson}
                  className="rounded-xl bg-primary px-5 py-2 text-xs font-bold text-primary-foreground shadow-xs hover:bg-primary/90"
                >
                  {isCreatingLesson ? 'Serverga saqlanmoqda…' : 'Darsni Saqlash'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Flashcard Manager Modal (Cleaner & Global Overrides) */}
      {showFlashcardManagerModal && (
        <AdminFlashcardManager
          isOpen={showFlashcardManagerModal}
          onClose={() => setShowFlashcardManagerModal(false)}
        />
      )}

      {/* Edit Preset Card Modal */}
      {editingPresetCard && (
        <div
          className="backdrop-blur-xs fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setEditingPresetCard(null)}
        >
          <div
            className="w-full max-w-md space-y-4 rounded-2xl border border-border bg-card p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h4 className="text-sm font-bold text-foreground">
                Kartani Tahrirlash (Global Override)
              </h4>
              <button
                type="button"
                onClick={() => setEditingPresetCard(null)}
                className="rounded-lg p-1 text-muted-foreground hover:text-foreground"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSavePresetCard} className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-bold text-foreground">Old tomoni (Front)</label>
                <input
                  type="text"
                  value={editFront}
                  onChange={(e) => setEditFront(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background p-2 font-bold text-foreground focus:border-primary focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block font-bold text-foreground">
                  O‘qilishi / Transkripsiya (Phonetic)
                </label>
                <input
                  type="text"
                  value={editPhonetic}
                  onChange={(e) => setEditPhonetic(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background p-2 font-medium text-foreground focus:border-primary focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block font-bold text-foreground">
                  Orqa tomoni (Tarjima)
                </label>
                <textarea
                  rows={2}
                  value={editBack}
                  onChange={(e) => setEditBack(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background p-2 text-foreground focus:border-primary focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block font-bold text-foreground">Misol Gap (Example)</label>
                <textarea
                  rows={2}
                  value={editExample}
                  onChange={(e) => setEditExample(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background p-2 text-foreground focus:border-primary focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <Button
                  type="submit"
                  disabled={isSavingCardOverride}
                  className="flex-1 py-2 font-bold"
                >
                  {isSavingCardOverride ? 'Saqlanmoqda...' : 'Saqlash'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingPresetCard(null)}
                  className="py-2"
                >
                  Bekor qilish
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
      {editingLesson && (
        <AdminLessonEditorModal
          lesson={editingLesson}
          onClose={() => setEditingLesson(null)}
          onSaved={(saved) =>
            setCustomLessons((current) =>
              current.map((item) => (item.id === saved.id ? saved : item)),
            )
          }
        />
      )}
      {showBulkLessonImport && (
        <AdminLessonBulkImportModal
          nextLessonNumberByLevel={nextLessonNumberByLevel}
          onClose={() => setShowBulkLessonImport(false)}
          onImported={async (imported) => {
            setCustomLessons((current) => [...imported, ...current]);
            await ContentImportHistoryService.record({
              content_type: 'lesson',
              file_name: null,
              source_type: 'json',
              total_count: imported.length,
              added_count: imported.length,
              updated_count: 0,
              failed_count: 0,
              status: 'completed',
              error_details: [],
              completed_at: new Date().toISOString(),
            });
          }}
        />
      )}
    </div>
  );
};
