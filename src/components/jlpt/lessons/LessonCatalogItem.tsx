import React from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Headphones,
  MessageSquare,
  Play,
  Sparkles,
} from 'lucide-react';
import { useSafeT } from '../../../hooks/useSafeT';
import type { Lesson } from '../../../types/lesson';
import type { JlptLevel, LessonCatalogProgress } from './lessonCatalogConfig';

interface LessonCatalogItemProps {
  lesson: Lesson;
  level: JlptLevel;
  progress?: LessonCatalogProgress;
  hasListening: boolean;
  scenarioId: string;
  onStartLesson: (lessonId: string) => void;
  onOpenListening: (lessonId: string) => void;
  onOpenSpeaking: (scenarioId: string) => void;
}

/**
 * Single lesson card using canonical semantic tokens, calm spacing, and >= 44px touch targets.
 */
export const LessonCatalogItem: React.FC<LessonCatalogItemProps> = ({
  lesson,
  level,
  progress,
  hasListening,
  scenarioId,
  onStartLesson,
  onOpenListening,
  onOpenSpeaking,
}) => {
  const t = useSafeT();
  const vocabCount = lesson.steps[0]?.learnData?.vocabulary?.length || 0;
  const grammarRules = lesson.steps[0]?.learnData?.grammarRules || [];
  const subtitle = lesson.steps[0]?.learnData?.subtitle || '';

  const isCompleted = progress?.status === 'completed';
  const isInProgress = progress?.status === 'in-progress';
  const isUnavailable = progress?.status === 'unavailable';
  const showListeningAction = !isUnavailable && (level === 'n5' || level === 'n4' || hasListening);

  const primaryLabel = isUnavailable
    ? t('lessons.catalog.statusUnavailable')
    : isCompleted
      ? t('lessons.catalog.reviewAction')
      : isInProgress
        ? t('lessons.catalog.continueButton')
        : t('lessons.catalog.startAction');

  const primaryAriaLabel = `${lesson.title}: ${primaryLabel.toLowerCase()}`;

  return (
    <article className="sm:p-ds-5 group flex min-w-0 flex-col justify-between rounded-lg border border-border-subtle bg-surface p-ds-4 shadow-xs transition-colors hover:border-primary/40">
      <div className="min-w-0">
        {/* Header metadata */}
        <div className="mb-ds-3 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-xs font-bold tabular-nums text-primary">
              {lesson.lessonNumber}
            </span>
            <span className="rounded-sm border border-border-subtle bg-surface-elevated px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
              JLPT {lesson.level}
            </span>
          </div>

          {isUnavailable ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-danger/10 px-2.5 py-0.5 text-[11px] font-semibold text-danger">
              <AlertCircle size={12} aria-hidden="true" />
              <span>{t('lessons.catalog.statusUnavailable')}</span>
            </span>
          ) : isCompleted ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-success/10 px-2.5 py-0.5 text-[11px] font-semibold text-success">
              <CheckCircle2 size={12} aria-hidden="true" />
              <span>
                {progress?.score !== undefined
                  ? `${progress.score}%`
                  : t('lessons.catalog.completedLabel')}
              </span>
            </span>
          ) : isInProgress && progress ? (
            <span className="inline-flex shrink-0 items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
              {progress.completedSteps > 0
                ? t('lessons.catalog.stepProgress', {
                    done: progress.completedSteps,
                    total: progress.totalSteps,
                  })
                : t('lessons.catalog.inProgressLabel')}
            </span>
          ) : lesson.estimatedDurationMinutes ? (
            <span className="shrink-0 rounded-full bg-surface-elevated px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
              {t('lessons.catalog.estimatedMinutes', {
                minutes: lesson.estimatedDurationMinutes,
              })}
            </span>
          ) : null}
        </div>

        {/* Title & subtitle */}
        <h3 className="line-clamp-2 break-words text-sm font-bold leading-relaxed text-foreground transition-colors group-hover:text-primary sm:text-base">
          {lesson.title}
        </h3>
        {subtitle && (
          <p className="mt-0.5 line-clamp-1 font-mono text-xs font-medium text-muted-foreground">
            {subtitle}
          </p>
        )}

        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
          {lesson.description}
        </p>

        {/* Compact meta stats */}
        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <BookOpen size={12} className="text-primary" aria-hidden="true" />
            <span>{t('lessons.catalog.vocabCount', { count: vocabCount })}</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <Sparkles size={12} className="text-warning" aria-hidden="true" />
            <span>{t('lessons.catalog.grammarCount', { count: grammarRules.length })}</span>
          </span>
          {showListeningAction && (
            <span className="inline-flex items-center gap-1 font-semibold text-info">
              <Headphones size={12} aria-hidden="true" />
              <span>{t('lessons.catalog.listeningLabel')}</span>
            </span>
          )}
        </div>

        {/* Grammar pattern previews */}
        {grammarRules.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {grammarRules.slice(0, 3).map((g, idx) => (
              <span
                key={idx}
                className="max-w-full truncate rounded-sm border border-border-subtle bg-surface-elevated px-2 py-0.5 text-[10px] font-medium text-foreground/85"
              >
                {g.pattern.length > 25 ? `${g.pattern.slice(0, 25)}...` : g.pattern}
              </span>
            ))}
            {grammarRules.length > 3 && (
              <span className="rounded-sm bg-surface-elevated px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                +{grammarRules.length - 3}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-border-subtle pt-4">
        <button
          type="button"
          onClick={() => onStartLesson(lesson.id)}
          disabled={isUnavailable}
          aria-label={primaryAriaLabel}
          className="flex min-h-11 min-w-0 flex-1 basis-full cursor-pointer touch-manipulation select-none items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Play size={13} fill="currentColor" aria-hidden="true" />
          <span className="truncate">{primaryLabel}</span>
        </button>

        {showListeningAction && (
          <button
            type="button"
            onClick={() => onOpenListening(lesson.id)}
            title={t('lessons.catalog.listeningTitle')}
            aria-label={`${lesson.title}: ${t('lessons.catalog.listeningTitle').toLowerCase()}`}
            className="flex min-h-11 min-w-0 flex-1 cursor-pointer touch-manipulation select-none items-center justify-center gap-1.5 rounded-md border border-border-subtle bg-surface-elevated px-3 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Headphones size={14} aria-hidden="true" />
            <span>{t('lessons.catalog.listeningAction')}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => onOpenSpeaking(scenarioId)}
          title={t('lessons.catalog.speakingTitle')}
          aria-label={`${lesson.title}: ${t('lessons.catalog.speakingTitle')}`}
          className="flex min-h-11 min-w-11 shrink-0 cursor-pointer touch-manipulation select-none items-center justify-center rounded-md border border-border-subtle bg-surface-elevated text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <MessageSquare size={15} aria-hidden="true" />
        </button>
      </div>
    </article>
  );
};
