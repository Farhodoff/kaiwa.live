import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { LEVEL_LOADERS } from '../../data/curriculum/curriculumLessons';
import { validateCurriculumLesson } from '../../data/curriculum/validateCurriculumStructure';
import {
  CanonicalLessonService,
  editableLessonContent,
  withCanonicalLessonContent,
  type CanonicalLessonAction,
  type CanonicalLessonContent,
  type CanonicalLessonVersion,
} from '../../services/CanonicalLessonService';
import type { Lesson, LessonStep } from '../../types/lesson';
import { LearnStepView } from '../lesson/LearnStepView';
import { PracticeStepView } from '../lesson/PracticeStepView';
import { TestStepView } from '../lesson/TestStepView';
import { Button } from '../ui/Button';

const labels: Record<string, string> = {
  title: 'Nomi',
  subtitle: 'Qisqa sarlavha',
  explanation: 'Izoh',
  keyPoints: 'Muhim qoidalar',
  vocabulary: 'Lug‘at',
  term: 'So‘z',
  reading: 'O‘qilishi',
  meaning: 'Ma’nosi',
  exampleSentence: 'Misol',
  exampleTranslation: 'Misol tarjimasi',
  grammarRules: 'Grammatika',
  pattern: 'Qolip',
  usageNotes: 'Qo‘llanishi',
  examples: 'Misollar',
  sentence: 'Jumla',
  translation: 'Tarjima',
  instructions: 'Ko‘rsatma',
  exercises: 'Mashqlar',
  questions: 'Savollar',
  prompt: 'Topshiriq',
  question: 'Savol',
  options: 'Javob variantlari',
  correctAnswer: 'To‘g‘ri javob',
  correctAnswerIndex: 'To‘g‘ri javob indeksi (0 dan boshlab)',
  audioUrl: 'Audio manzili',
  audioScript: 'Sintez uchun matn',
  audioTranscript: 'Audio transkripti',
  audioTitle: 'Audio nomi',
  dialogue: 'Dialog',
  lines: 'Dialog satrlari',
  japanese: 'Yaponcha matn',
  uzbek: 'O‘zbekcha matn',
  speaker: 'So‘zlovchi',
  learnData: 'Mavzu',
  practiceData: 'Mashq',
  testData: 'Test',
  passingScorePercentage: 'O‘tish bali (%)',
  estimatedMinutes: 'Davomiylik (daqiqa)',
  kanji: 'Kanji',
  description: 'Tavsif',
  steps: 'Bosqichlar',
};
const lockedFields = new Set(['id', 'type', 'category']);

function editableFields(value: Record<string, unknown>) {
  const fields = { ...value };
  if ('question' in value || 'prompt' in value) {
    fields.explanation ??= '';
    fields.audioTitle ??= '';
    fields.audioUrl ??= '';
    fields.audioScript ??= '';
    if ('question' in value) fields.audioTranscript ??= '';
  }
  if ('term' in value) {
    fields.reading ??= '';
    fields.exampleSentence ??= '';
    fields.exampleTranslation ??= '';
  }
  if ('pattern' in value) fields.usageNotes ??= '';
  return Object.entries(fields).filter(([key]) => !lockedFields.has(key));
}

function LessonField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  if (typeof value === 'string' || typeof value === 'number') {
    return (
      <label className="block space-y-1 text-sm">
        <span>{label}</span>
        {typeof value === 'number' ? (
          <input
            className="w-full rounded border bg-background p-2"
            type="number"
            value={value}
            onChange={(event) => onChange(Number(event.target.value))}
          />
        ) : (
          <textarea
            className="w-full rounded border bg-background p-2"
            rows={value.length > 90 ? 4 : 1}
            value={value}
            onChange={(event) => onChange(event.target.value)}
          />
        )}
      </label>
    );
  }

  if (value === null || typeof value !== 'object') return null;
  if (Array.isArray(value)) {
    return (
      <details className="rounded border p-2">
        <summary>
          {label} ({value.length})
        </summary>
        <div className="mt-2 space-y-2">
          {value.map((item, index) => (
            <LessonField
              key={index}
              label={`${label} ${index + 1}`}
              value={item}
              onChange={(updated) =>
                onChange(value.map((current, i) => (i === index ? updated : current)))
              }
            />
          ))}
        </div>
      </details>
    );
  }

  const record = value as Record<string, unknown>;
  return (
    <details className="rounded border p-2">
      <summary>{typeof record.id === 'string' ? `${label} · ${record.id}` : label}</summary>
      <div className="mt-2 space-y-2">
        {editableFields(record).map(([key, field]) => (
          <LessonField
            key={key}
            label={labels[key] ?? key}
            value={field}
            onChange={(updated) => onChange({ ...record, [key]: updated })}
          />
        ))}
      </div>
    </details>
  );
}

function LessonPreview({
  lesson,
  step,
  width,
}: {
  lesson: Lesson;
  step: LessonStep;
  width: number;
}) {
  const [target, setTarget] = useState<HTMLElement | null>(null);
  return (
    <>
      <iframe
        title="Dars ko‘rinishi"
        sandbox="allow-same-origin"
        srcDoc="<!doctype html><html><head></head><body></body></html>"
        style={{ width }}
        className="mx-auto block h-[65vh] rounded border bg-background"
        onLoad={(event) => {
          const doc = event.currentTarget.contentDocument;
          if (!doc) return;
          doc.documentElement.className = document.documentElement.className;
          doc.documentElement.style.cssText = document.documentElement.style.cssText;
          doc.body.className = 'bg-background p-4 text-foreground';
          const base = doc.createElement('base');
          base.href = document.baseURI;
          doc.head.replaceChildren(
            base,
            ...Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'), (node) =>
              node.cloneNode(true),
            ),
          );
          setTarget(doc.body);
        }}
      />
      {target &&
        createPortal(
          <main key={step.id} className="mx-auto max-w-4xl space-y-4">
            <h2 className="text-xl font-semibold">{lesson.title}</h2>
            <p>{lesson.description}</p>
            <h3 className="font-semibold">{step.title}</h3>
            {step.learnData && (
              <LearnStepView
                content={step.learnData}
                language={lesson.language}
                lesson={lesson}
                preview
              />
            )}
            {step.practiceData && <PracticeStepView {...step.practiceData} />}
            {step.testData && <TestStepView {...step.testData} />}
          </main>,
          target,
        )}
    </>
  );
}

function changedFields(before: unknown, after: unknown, path = ''): string[] {
  if (Object.is(before, after)) return [];
  if (before && after && typeof before === 'object' && typeof after === 'object') {
    const previous = before as Record<string, unknown>;
    const next = after as Record<string, unknown>;
    return [...new Set([...Object.keys(previous), ...Object.keys(next)])].flatMap((key) =>
      changedFields(
        previous[key],
        next[key],
        [path, labels[key] ?? key].filter(Boolean).join(' › '),
      ),
    );
  }
  const display = (value: unknown) =>
    typeof value === 'object' ? JSON.stringify(value) : String(value ?? '—');
  return [`${path}: ${display(before)} → ${display(after)}`];
}

export function CanonicalLessonEditor({
  lesson,
  onClose,
}: {
  lesson: Lesson;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [baseline, setBaseline] = useState<Lesson>();
  const [versions, setVersions] = useState<CanonicalLessonVersion[]>([]);
  const [form, setForm] = useState<CanonicalLessonContent>();
  const [saved, setSaved] = useState<CanonicalLessonContent>();
  const [stepIndex, setStepIndex] = useState(0);
  const [previewWidth, setPreviewWidth] = useState(0);
  const [restore, setRestore] = useState<number>();
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [hasMore, setHasMore] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    const element = dialog.current;
    if (!element || element.open) return;
    if (typeof element.showModal === 'function') element.showModal();
    else element.open = true;
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([LEVEL_LOADERS[lesson.level](), CanonicalLessonService.listVersions(lesson.id)])
      .then(([lessons, rows]) => {
        if (!active) return;
        const source = lessons.find((item) => item.id === lesson.id);
        if (!source) throw new Error('Kanonik dars topilmadi.');
        const content = rows[0]?.content ?? editableLessonContent(source);
        setBaseline(source);
        setVersions(rows);
        setHasMore(rows.length === 20);
        setSaved(content);
        setForm(content);
        setRestore(undefined);
      })
      .catch((issue: Error) => {
        if (active) setError(issue.message);
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [lesson.id, lesson.level, loadAttempt]);

  const latest = versions[0];
  const dirty = form !== saved;
  const step = form?.steps[stepIndex];

  async function write(action: CanonicalLessonAction) {
    if (!form || !baseline || busy) return;
    setBusy(true);
    setError('');
    try {
      if (action === 'submit') {
        const profile = ['N5', 'N4'].includes(baseline.level) ? 'N5_N4' : 'N3_N2_N1';
        const issues = validateCurriculumLesson(
          withCanonicalLessonContent(baseline, form),
          profile,
        );
        if (issues.length) throw new Error(`${issues[0].path} — ${issues[0].message}`);
      }
      const result = await CanonicalLessonService.write(
        lesson.id,
        latest?.version ?? 0,
        action,
        action === 'save' ? form : undefined,
        action === 'rollback' ? restore : undefined,
      );
      const content = result.content ?? editableLessonContent(baseline);
      setVersions((current) => [result, ...current]);
      setSaved(content);
      setForm(content);
      setRestore(undefined);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : 'Versiya saqlanmadi.');
    } finally {
      setBusy(false);
    }
  }

  async function loadMore() {
    setBusy(true);
    setError('');
    try {
      const rows = await CanonicalLessonService.listVersions(lesson.id, versions.at(-1)?.version);
      setVersions((current) => [...current, ...rows]);
      setHasMore(rows.length === 20);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : 'Versiyalar yuklanmadi.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="canonical-lesson-title"
      onCancel={(event) => event.preventDefault()}
      className="m-auto max-h-[94vh] w-[min(95vw,76rem)] overflow-auto rounded-xl border bg-card p-5 text-foreground backdrop:bg-black/60"
    >
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h2 id="canonical-lesson-title" className="text-lg font-semibold">
            {lesson.level} · {lesson.title}
          </h2>
          <p className="text-sm text-muted-foreground">
            {latest ? `v${latest.version} · ${latest.status}` : 'Kanonik versiya'}
          </p>
        </div>
        <Button variant="outline" disabled={busy} onClick={onClose}>
          {dirty ? 'Saqlamasdan yopish' : 'Yopish'}
        </Button>
      </div>
      {error && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <p role="alert">{error}</p>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => {
              if (dirty && !window.confirm('Saqlanmagan o‘zgarishlar bekor qilinsinmi?')) return;
              setBusy(true);
              setError('');
              setLoadAttempt((value) => value + 1);
            }}
          >
            Qayta yuklash
          </Button>
        </div>
      )}
      {busy && <p role="status">Yuklanmoqda…</p>}
      {form && baseline && step && (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            <Button disabled={busy || !dirty} onClick={() => void write('save')}>
              Qoralamani saqlash
            </Button>
            {latest?.status === 'draft' && (
              <Button disabled={busy || dirty} onClick={() => void write('submit')}>
                Reviewga yuborish
              </Button>
            )}
            {latest?.status === 'review' && (
              <Button disabled={busy || dirty} onClick={() => void write('publish')}>
                Nashr qilish
              </Button>
            )}
            <Button variant="outline" onClick={() => setPreviewWidth(previewWidth ? 0 : 390)}>
              {previewWidth ? 'Tahrirga qaytish' : 'Oldindan ko‘rish'}
            </Button>
          </div>
          <label className="mb-3 block text-sm">
            Dars bosqichi
            <select
              value={stepIndex}
              onChange={(event) => setStepIndex(Number(event.target.value))}
              className="ml-2 rounded border bg-background p-2"
            >
              {form.steps.map((item, index) => (
                <option key={item.id} value={index}>
                  {item.title}
                </option>
              ))}
            </select>
          </label>
          {previewWidth ? (
            <div className="space-y-2">
              <div className="flex gap-2">
                <Button
                  variant={previewWidth === 390 ? 'default' : 'outline'}
                  onClick={() => setPreviewWidth(390)}
                >
                  Mobil
                </Button>
                <Button
                  variant={previewWidth === 1100 ? 'default' : 'outline'}
                  onClick={() => setPreviewWidth(1100)}
                >
                  Desktop
                </Button>
              </div>
              <div className="overflow-x-auto">
                <LessonPreview
                  lesson={withCanonicalLessonContent(baseline, form)}
                  step={step}
                  width={previewWidth}
                />
              </div>
            </div>
          ) : (
            <fieldset disabled={busy} className="space-y-3">
              <LessonField
                label="Dars nomi"
                value={form.title}
                onChange={(title) => setForm({ ...form, title: title as string })}
              />
              <LessonField
                label="Tavsif"
                value={form.description}
                onChange={(description) => setForm({ ...form, description: description as string })}
              />
              <LessonField
                key={step.id}
                label={step.title}
                value={step}
                onChange={(next) =>
                  setForm({
                    ...form,
                    steps: form.steps.map((item, index) =>
                      index === stepIndex ? (next as LessonStep) : item,
                    ),
                  })
                }
              />
            </fieldset>
          )}
          <details className="mt-5 rounded border p-3">
            <summary>Versiya tarixi</summary>
            {latest?.status === 'published' && (
              <div className="mt-3 flex flex-wrap gap-2">
                <select
                  aria-label="Qaytariladigan versiya"
                  value={restore ?? ''}
                  onChange={(event) =>
                    setRestore(event.target.value === '' ? undefined : Number(event.target.value))
                  }
                  className="rounded border bg-background p-2"
                >
                  <option value="">Versiyani tanlang</option>
                  <option value={0}>Asl kanonik dars</option>
                  {versions
                    .slice(1)
                    .filter((item) => item.status === 'published')
                    .map((item) => (
                      <option key={item.version} value={item.version}>
                        v{item.version}
                      </option>
                    ))}
                </select>
                <Button
                  variant="outline"
                  disabled={restore === undefined || busy || dirty}
                  onClick={() => {
                    if (window.confirm('Tanlangan versiya o‘quvchilarga chiqarilsinmi?'))
                      void write('rollback');
                  }}
                >
                  Versiyani qaytarish
                </Button>
              </div>
            )}
            <ol className="mt-3 space-y-2 text-sm">
              {versions.map((row, index) => {
                const previous = versions[index + 1];
                const original = editableLessonContent(baseline);
                const shouldCompare = previous || row.version === 1;
                return (
                  <li key={row.version} className="rounded border p-2">
                    <details>
                      <summary>
                        v{row.version} · {row.status} ·{' '}
                        {new Date(row.created_at).toLocaleString('uz-UZ')}
                      </summary>
                      <p>Admin ID · {row.actor_id}</p>
                      {row.restored_from !== null && (
                        <p>Qaytarilgan versiya · v{row.restored_from}</p>
                      )}
                      {shouldCompare ? (
                        <ul className="list-disc break-words pl-5">
                          {changedFields(
                            previous?.content ?? original,
                            row.content ?? original,
                          ).map((change) => (
                            <li key={change}>{change}</li>
                          ))}
                        </ul>
                      ) : (
                        <p>Taqqoslash uchun oldingi versiyani yuklang.</p>
                      )}
                    </details>
                  </li>
                );
              })}
            </ol>
            {hasMore && (
              <Button variant="outline" disabled={busy} onClick={() => void loadMore()}>
                Oldingi versiyalar
              </Button>
            )}
          </details>
        </>
      )}
    </dialog>
  );
}
