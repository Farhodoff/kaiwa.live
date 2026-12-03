import React, { useRef, useState } from 'react';
import JSZip from 'jszip';
import { AlertTriangle, CheckCircle2, FileArchive, Upload, X } from 'lucide-react';
import {
  AdminLessonService,
  type AdminLessonLevel,
  type AdminLessonRecord,
  type BulkAdminLessonInput,
  type BulkLessonValidationIssue,
} from '../../services/AdminLessonService';
import type { LessonStep } from '../../types/lesson';
import { toast } from '../../hooks/use-toast';
import { Button } from '../ui/Button';

interface AdminLessonBulkImportModalProps {
  nextLessonNumberByLevel: Record<AdminLessonLevel, number>;
  onClose: () => void;
  onImported: (lessons: AdminLessonRecord[]) => void;
}

const getObjects = (value: unknown): Record<string, unknown>[] => {
  if (Array.isArray(value))
    return value.filter(
      (item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object',
    );
  if (value && typeof value === 'object') {
    const root = value as Record<string, unknown>;
    if (Array.isArray(root.lessons)) return getObjects(root.lessons);
    return [root];
  }
  throw new Error('JSON ildizi dars obyekti, massiv yoki { lessons: [] } bo‘lishi kerak.');
};

const normalizeLessons = (
  rawLessons: Record<string, unknown>[],
  initialNumbers: Record<AdminLessonLevel, number>,
): BulkAdminLessonInput[] => {
  const counters = { ...initialNumbers };
  return rawLessons.map((raw) => {
    const level = String(raw.level || '').toUpperCase() as AdminLessonLevel;
    const suppliedNumber = Number(raw.lessonNumber ?? raw.lesson_number);
    const lessonNumber =
      Number.isInteger(suppliedNumber) && suppliedNumber > 0
        ? suppliedNumber
        : counters[level] || 1;
    if (counters[level]) counters[level] = Math.max(counters[level], lessonNumber + 1);
    const steps = Array.isArray(raw.steps) ? (raw.steps as LessonStep[]) : [];
    return {
      level,
      book: String(raw.book || ''),
      unitTitle: String(raw.unitTitle ?? raw.unit_title ?? ''),
      lessonNumber,
      title: String(raw.title || ''),
      description: String(raw.description || ''),
      estimatedMinutes:
        Number(raw.estimatedMinutes ?? raw.estimated_minutes) ||
        steps.reduce((sum, step) => sum + (Number(step.estimatedMinutes) || 0), 0),
      steps,
    };
  });
};

export const AdminLessonBulkImportModal: React.FC<AdminLessonBulkImportModalProps> = ({
  nextLessonNumberByLevel,
  onClose,
  onImported,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState('');
  const [lessons, setLessons] = useState<BulkAdminLessonInput[]>([]);
  const [issues, setIssues] = useState<BulkLessonValidationIssue[]>([]);
  const [reading, setReading] = useState(false);
  const [importing, setImporting] = useState(false);

  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setReading(true);
    setLessons([]);
    setIssues([]);
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error('Fayl hajmi 10 MB dan oshmasligi kerak.');
      let rawLessons: Record<string, unknown>[] = [];
      if (file.name.toLowerCase().endsWith('.zip')) {
        const zip = await JSZip.loadAsync(file);
        const jsonFiles = Object.values(zip.files).filter(
          (entry) => !entry.dir && entry.name.toLowerCase().endsWith('.json'),
        );
        if (jsonFiles.length === 0) throw new Error('ZIP ichida JSON fayl topilmadi.');
        for (const entry of jsonFiles) {
          rawLessons.push(...getObjects(JSON.parse(await entry.async('text'))));
        }
      } else if (file.name.toLowerCase().endsWith('.json')) {
        rawLessons = getObjects(JSON.parse(await file.text()));
      } else {
        throw new Error('Faqat .json yoki .zip fayl tanlang.');
      }
      if (rawLessons.length > 100) throw new Error('Bir importda ko‘pi bilan 100 ta dars mumkin.');
      const normalized = normalizeLessons(rawLessons, nextLessonNumberByLevel);
      const validation = AdminLessonService.validateBulk(normalized);
      setFileName(file.name);
      setLessons(normalized);
      setIssues(validation);
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Import fayli o‘qilmadi',
        description: error instanceof Error ? error.message : 'Noma’lum xatolik.',
      });
    } finally {
      setReading(false);
      event.target.value = '';
    }
  };

  const handleImport = async () => {
    if (lessons.length === 0 || issues.length > 0 || importing) return;
    setImporting(true);
    try {
      const saved = await AdminLessonService.bulkCreate(lessons);
      onImported(saved);
      toast({
        title: '✅ Bulk import yakunlandi',
        description: `${saved.length} ta dars qoralama holatida saqlandi.`,
      });
      onClose();
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Bulk import bajarilmadi',
        description: error instanceof Error ? error.message : 'Hech bir dars saqlanmadi.',
      });
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <h2 className="text-base font-black text-foreground">Darslarni bulk import qilish</h2>
            <p className="text-xs text-muted-foreground">
              JSON/ZIP • preflight • faqat qoralama • atomik saqlash
            </p>
          </div>
          <button
            type="button"
            aria-label="Yopish"
            onClick={onClose}
            className="rounded-lg p-2 text-muted-foreground hover:bg-muted"
          >
            <X size={18} />
          </button>
        </div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json,application/zip,.zip"
            onChange={handleFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border bg-muted/20 px-4 py-10 text-center hover:border-primary/60"
          >
            <FileArchive size={28} className="text-primary" />
            <span className="mt-2 text-sm font-black text-foreground">JSON yoki ZIP tanlang</span>
            <span className="mt-1 text-xs text-muted-foreground">
              ZIP ichidagi barcha .json fayllar tekshiriladi (maks. 10 MB / 100 dars)
            </span>
          </button>

          {(reading || fileName) && (
            <div className="rounded-xl border border-border p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-foreground">
                  {reading ? 'Tekshirilmoqda…' : fileName}
                </span>
                {!reading &&
                  (issues.length === 0 ? (
                    <span className="flex items-center gap-1 text-xs font-bold text-emerald-600">
                      <CheckCircle2 size={15} /> Importga tayyor
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-xs font-bold text-amber-600">
                      <AlertTriangle size={15} /> {issues.length} darsda xato
                    </span>
                  ))}
              </div>
              {!reading && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {lessons.length} ta dars topildi. Fayldagi status e’tiborga olinmaydi: barchasi
                  draft bo‘ladi.
                </p>
              )}
            </div>
          )}

          {issues.length > 0 && (
            <div className="space-y-2">
              {issues.map((lessonIssue) => (
                <div
                  key={`${lessonIssue.index}-${lessonIssue.title}`}
                  className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3"
                >
                  <h3 className="text-xs font-black text-foreground">
                    #{lessonIssue.index + 1} {lessonIssue.title}
                  </h3>
                  <ul className="mt-1 space-y-1 text-xs text-muted-foreground">
                    {lessonIssue.issues.map((issue, index) => (
                      <li key={`${issue.path}-${index}`}>
                        • {issue.path}: {issue.message}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="flex justify-end gap-2 border-t border-border px-5 py-3">
          <Button type="button" variant="secondary" onClick={onClose}>
            Bekor qilish
          </Button>
          <Button
            type="button"
            onClick={handleImport}
            disabled={reading || importing || lessons.length === 0 || issues.length > 0}
            className="gap-1.5"
          >
            <Upload size={14} />{' '}
            {importing ? 'Saqlanmoqda…' : `${lessons.length || 0} darsni import qilish`}
          </Button>
        </div>
      </div>
    </div>
  );
};
