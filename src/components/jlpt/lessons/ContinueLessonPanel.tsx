import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Layers, Play } from 'lucide-react';
import { useSafeT } from '../../../hooks/useSafeT';
import type { Lesson } from '../../../types/lesson';
import type { LessonCatalogProgress } from './lessonCatalogConfig';

interface ContinueLessonPanelProps {
  lesson: Lesson | null;
  progress?: LessonCatalogProgress;
  allCompleted?: boolean;
  onStartLesson: (lessonId: string) => void;
}

/**
 * Highlights the learner's next concrete lesson to continue or start without inventing fake progress.
 * When all lessons in the active level are finished, offers a clean review link instead of a dead end.
 */
export const ContinueLessonPanel: React.FC<ContinueLessonPanelProps> = ({
  lesson,
  progress,
  allCompleted = false,
  onStartLesson,
}) => {
  const t = useSafeT();

  if (!lesson && allCompleted) {
    return (
      <section
        aria-label={t('lessons.catalog.allCompletedTitle')}
        className="sm:p-ds-5 flex flex-col gap-ds-3 rounded-lg border border-success/30 bg-success/10 p-ds-4 shadow-xs sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex min-w-0 items-center gap-3">
          <CheckCircle2 size={20} className="shrink-0 text-success" aria-hidden="true" />
          <p className="text-sm font-semibold text-foreground">
            {t('lessons.catalog.allCompletedTitle')}
          </p>
        </div>

        <Link
          to="/flashcards?cardLang=ja"
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-md border border-border-subtle bg-surface px-4 text-xs font-semibold text-foreground transition-colors hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <Layers size={15} aria-hidden="true" />
          <span>{t('lessons.catalog.allCompletedReviewAction')}</span>
        </Link>
      </section>
    );
  }

  if (!lesson) return null;

  const isInProgress = Boolean(progress && !progress.completed && progress.completedSteps > 0);
  const actionText = isInProgress
    ? t('lessons.catalog.continueAction')
    : t('lessons.catalog.startNextAction');

  return (
    <section
      aria-label={t('lessons.catalog.continueEyebrow')}
      className="sm:p-ds-5 flex flex-col gap-ds-3 rounded-lg border border-primary/25 bg-surface p-ds-4 shadow-xs sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-primary">
            {t('lessons.catalog.continueEyebrow')}
          </span>
          {isInProgress && progress && (
            <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
              {t('lessons.catalog.stepProgress', {
                done: progress.completedSteps,
                total: progress.totalSteps,
              })}
            </span>
          )}
        </div>
        <h2 className="ds-item-title truncate text-foreground">{lesson.title}</h2>
        <p className="ds-body line-clamp-2">{lesson.description}</p>
      </div>

      <button
        type="button"
        onClick={() => onStartLesson(lesson.id)}
        className="inline-flex min-h-11 shrink-0 cursor-pointer touch-manipulation select-none items-center justify-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <Play size={15} fill="currentColor" aria-hidden="true" />
        <span>{actionText}</span>
      </button>
    </section>
  );
};
