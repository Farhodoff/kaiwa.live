import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  FileJson,
  Save,
  Upload,
  X,
} from 'lucide-react';
import {
  AdminLessonService,
  type AdminLessonRecord,
  type AdminLessonStatus,
} from '../../services/AdminLessonService';
import type { LessonStep } from '../../types/lesson';
import { Button } from '../ui/Button';
import { toast } from '../../hooks/use-toast';
import { AdminLessonVisualBuilder } from './AdminLessonVisualBuilder';
import { AdminLessonPreviewModal } from './AdminLessonPreviewModal';

interface AdminLessonEditorModalProps {
  lesson: AdminLessonRecord;
  onClose: () => void;
  onSaved: (lesson: AdminLessonRecord) => void;
}

const makeTemplate = (level: AdminLessonRecord['level']): LessonStep[] => {
  const prefix = `custom-${level.toLowerCase()}`;
  const learn: LessonStep = {
    id: `${prefix}-learn`,
    title: 'Yangi mavzuni o‘rganish',
    type: 'learn',
    estimatedMinutes: 10,
    learnData: {
      title: 'Mavzu nomi',
      explanation: 'Bu yerga mavzuning tushunarli nazariy izohini yozing.',
      keyPoints: ['Asosiy qoida'],
      vocabulary: [
        {
          term: '例',
          reading: 'れい',
          meaning: 'misol',
          exampleSentence: 'これは例です。',
          exampleTranslation: 'Bu misol.',
        },
      ],
      grammarRules: [
        {
          pattern: '〜です',
          meaning: 'Muloyim tasdiq shakli',
          examples: [{ sentence: '学生です。', translation: 'Talabaman.' }],
        },
      ],
    },
  };
  const practice: LessonStep = {
    id: `${prefix}-practice`,
    title: 'Mashq',
    type: 'practice',
    estimatedMinutes: 5,
    practiceData: {
      instructions: 'To‘g‘ri javobni tanlang.',
      exercises: [1, 2].map((number) => ({
        id: `${prefix}-practice-${number}`,
        type: 'multiple-choice' as const,
        prompt: `${number}-mashq savolini yozing.`,
        options: ['To‘g‘ri javob', 'Noto‘g‘ri javob'],
        correctAnswer: 0,
        explanation: 'Nima sababdan shu javob to‘g‘ri ekanini tushuntiring.',
      })),
    },
  };
  const test: LessonStep = {
    id: `${prefix}-test`,
    title: 'Yakuniy test',
    type: 'test',
    estimatedMinutes: level === 'N5' || level === 'N4' ? 5 : 10,
    testData: {
      instructions: 'Savollarga javob bering.',
      passingScorePercentage: 75,
      questions: [1, 2, 3, 4].map((number) => ({
        id: `${prefix}-test-${number}`,
        question: `${number}-test savolini yozing.`,
        options: ['A', 'B', 'C', 'D'],
        correctAnswerIndex: 0,
        explanation: 'Javob izohini yozing.',
        category: 'grammar' as const,
      })),
    },
  };
  if (level !== 'N5' && level !== 'N4') return [learn, practice, test];
  return [
    learn,
    practice,
    test,
    {
      id: `${prefix}-listening`,
      title: 'Tinglab tushunish',
      type: 'test',
      estimatedMinutes: 5,
      testData: {
        instructions: 'Audio yoki audio skriptni tinglab javob bering.',
        passingScorePercentage: 70,
        questions: [
          {
            id: `${prefix}-listening-1`,
            question: 'Tinglash savolini yozing.',
            audioScript: 'ここに音声用の日本語スクリプトを書いてください。',
            options: ['A', 'B', 'C', 'D'],
            correctAnswerIndex: 0,
            explanation: 'Tinglash savoli javobining izohi.',
            category: 'listening',
          },
        ],
      },
    },
  ];
};

export const AdminLessonEditorModal: React.FC<AdminLessonEditorModalProps> = ({
  lesson,
  onClose,
  onSaved,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [title, setTitle] = useState(lesson.title);
  const [description, setDescription] = useState(lesson.description);
  const [book, setBook] = useState(lesson.book);
  const [unitTitle, setUnitTitle] = useState(lesson.unit_title);
  const [status, setStatus] = useState<AdminLessonStatus>(lesson.status);
  const [contentJson, setContentJson] = useState(JSON.stringify(lesson.steps, null, 2));
  const [saving, setSaving] = useState(false);
  const [editorMode, setEditorMode] = useState<'visual' | 'json'>('visual');
  const [showPreview, setShowPreview] = useState(false);
  const parsedContent = useMemo(() => {
    try {
      const parsed = JSON.parse(contentJson);
      if (!Array.isArray(parsed)) throw new Error('JSON ildizi steps massivi bo‘lishi kerak.');
      return { steps: parsed as LessonStep[], error: '' };
    } catch (error) {
      return {
        steps: null,
        error: error instanceof Error ? error.message : 'JSON formati noto‘g‘ri.',
      };
    }
  }, [contentJson]);
  const parsedSteps = parsedContent.steps;
  const parseError = parsedContent.error;

  const duration = parsedSteps?.reduce(
    (total, step) => total + (Number(step.estimatedMinutes) || 0),
    0,
  );
  const validation = parsedSteps
    ? AdminLessonService.validateForPublish(lesson, {
        title,
        description,
        book,
        unitTitle,
        estimatedMinutes: duration || lesson.estimated_minutes,
        status,
        steps: parsedSteps,
      })
    : [];

  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const steps = Array.isArray(parsed) ? parsed : parsed.steps;
      if (!Array.isArray(steps)) throw new Error('Faylda steps massivi topilmadi.');
      if (!Array.isArray(parsed) && typeof parsed === 'object' && parsed) {
        if (typeof parsed.title === 'string') setTitle(parsed.title);
        if (typeof parsed.description === 'string') setDescription(parsed.description);
        if (typeof parsed.unitTitle === 'string') setUnitTitle(parsed.unitTitle);
      }
      setContentJson(JSON.stringify(steps, null, 2));
      toast({
        title: 'JSON dars fayli yuklandi',
        description: `${steps.length} ta bosqich topildi.`,
      });
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Fayl o‘qilmadi',
        description: error instanceof Error ? error.message : 'JSON fayl noto‘g‘ri.',
      });
    } finally {
      event.target.value = '';
    }
  };

  const handleSave = async () => {
    if (!parsedSteps || saving) return;
    setSaving(true);
    try {
      const saved = await AdminLessonService.update(lesson, {
        title,
        description,
        book,
        unitTitle,
        estimatedMinutes: duration || lesson.estimated_minutes,
        status,
        steps: parsedSteps,
      });
      onSaved(saved);
      toast({
        title:
          status === 'published' ? '✅ Dars foydalanuvchilarga nashr qilindi' : '✅ Dars saqlandi',
        description: `${saved.title} — ${saved.steps.length} ta bosqich.`,
      });
      onClose();
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Dars saqlanmadi',
        description: error instanceof Error ? error.message : 'Noma’lum xatolik.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    if (!parsedSteps) return;
    const payload = {
      title: title.trim(),
      description: description.trim(),
      book: book.trim(),
      unitTitle: unitTitle.trim(),
      level: lesson.level,
      status,
      steps: parsedSteps,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${lesson.lesson_key}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm">
      <div className="flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-4 py-3 sm:px-5">
          <div>
            <h2 className="text-base font-black text-foreground">Dars kontenti editori</h2>
            <p className="text-xs text-muted-foreground">
              {lesson.level} • {lesson.lesson_key}
            </p>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-muted-foreground hover:bg-muted">
            <X size={18} />
          </button>
        </div>

        <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto p-4 sm:p-5 lg:grid-cols-[340px_1fr] lg:overflow-hidden">
          <div className="space-y-3 lg:overflow-y-auto lg:pr-1">
            <label className="block text-xs font-bold text-foreground">
              Dars nomi
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-background p-2.5"
              />
            </label>
            <label className="block text-xs font-bold text-foreground">
              Tavsif
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                className="mt-1 w-full rounded-lg border border-border bg-background p-2.5"
              />
            </label>
            <label className="block text-xs font-bold text-foreground">
              Kitob / kurs
              <input
                value={book}
                onChange={(e) => setBook(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-background p-2.5"
              />
            </label>
            <label className="block text-xs font-bold text-foreground">
              Unit / bob
              <input
                value={unitTitle}
                onChange={(e) => setUnitTitle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-background p-2.5"
              />
            </label>
            <label className="block text-xs font-bold text-foreground">
              Holat
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as AdminLessonStatus)}
                className="mt-1 w-full rounded-lg border border-border bg-background p-2.5"
              >
                <option value="draft">Qoralama</option>
                <option value="review">Tekshiruvda</option>
                <option value="published">Foydalanuvchilarga nashr qilish</option>
              </select>
            </label>

            <div className="rounded-xl border border-border bg-muted/30 p-3 text-xs">
              <div className="font-bold text-foreground">Tekshiruv natijasi</div>
              <div className="mt-1 flex items-center gap-1.5">
                {parseError || validation.length > 0 ? (
                  <AlertTriangle size={14} className="text-amber-500" />
                ) : (
                  <CheckCircle2 size={14} className="text-emerald-500" />
                )}
                <span className="text-muted-foreground">
                  {parseError
                    ? 'JSON xatosi'
                    : validation.length > 0
                      ? `${validation.length} ta muammo`
                      : 'Publish uchun tayyor'}
                </span>
              </div>
              {validation.length > 0 && (
                <ul className="mt-2 max-h-36 space-y-1 overflow-y-auto text-[11px] text-muted-foreground">
                  {validation.slice(0, 12).map((issue, index) => (
                    <li key={`${issue.path}-${index}`}>
                      • {issue.path}: {issue.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="flex min-h-[520px] flex-col lg:min-h-0">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-black text-foreground">
                  {editorMode === 'visual' ? 'Vizual dars konstruktori' : 'Dars bosqichlari JSON'}
                </h3>
                <p className="text-[11px] text-muted-foreground">
                  {editorMode === 'visual'
                    ? 'Lug‘at, grammatika, mashq, test va tinglash kontentini JSON yozmasdan boshqaring.'
                    : 'Learn, vocabulary, grammar, practice, test va audioScript shu yerda saqlanadi.'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setEditorMode(editorMode === 'visual' ? 'json' : 'visual')}
                  className="text-xs"
                >
                  {editorMode === 'visual' ? 'To‘liq JSON' : 'Vizual konstruktor'}
                </Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleFile}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => fileInputRef.current?.click()}
                  className="gap-1.5 text-xs"
                >
                  <Upload size={14} /> JSON fayl
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() =>
                    setContentJson(JSON.stringify(makeTemplate(lesson.level), null, 2))
                  }
                  className="gap-1.5 text-xs"
                >
                  <FileJson size={14} /> Namuna yaratish
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleExport}
                  disabled={!parsedSteps}
                  className="gap-1.5 text-xs"
                >
                  <Download size={14} /> Yuklab olish
                </Button>
              </div>
            </div>
            {editorMode === 'visual' && parsedSteps ? (
              <AdminLessonVisualBuilder
                steps={parsedSteps}
                onChange={(steps) => setContentJson(JSON.stringify(steps, null, 2))}
              />
            ) : (
              <textarea
                value={contentJson}
                onChange={(e) => setContentJson(e.target.value)}
                spellCheck={false}
                className="min-h-[440px] flex-1 resize-none rounded-xl border border-border bg-slate-950 p-3 font-mono text-xs leading-relaxed text-slate-100 outline-none focus:ring-2 focus:ring-primary"
              />
            )}
            {parseError && <p className="mt-2 text-xs font-medium text-red-500">{parseError}</p>}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 sm:px-5">
          <span className="text-xs text-muted-foreground">
            {parsedSteps?.length || 0} bosqich • {duration || 0} daqiqa
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setShowPreview(true)}
              disabled={!parsedSteps || parsedSteps.length === 0}
              className="gap-1.5"
            >
              <Eye size={14} /> Preview
            </Button>
            <Button type="button" variant="secondary" onClick={onClose}>
              Bekor qilish
            </Button>
            <Button
              type="button"
              onClick={handleSave}
              disabled={!parsedSteps || saving || (status === 'published' && validation.length > 0)}
              className="gap-1.5"
            >
              <Save size={14} />{' '}
              {saving
                ? 'Saqlanmoqda…'
                : status === 'published'
                  ? 'Tekshirish va nashr qilish'
                  : 'Darsni saqlash'}
            </Button>
          </div>
        </div>
      </div>
      {showPreview && parsedSteps && (
        <AdminLessonPreviewModal
          lesson={AdminLessonService.toLesson({
            ...lesson,
            title: title.trim() || lesson.title,
            description: description.trim(),
            book: book.trim(),
            unit_title: unitTitle.trim(),
            estimated_minutes: duration || lesson.estimated_minutes,
            status: 'draft',
            steps: parsedSteps,
          })}
          onClose={() => setShowPreview(false)}
        />
      )}
    </div>
  );
};
