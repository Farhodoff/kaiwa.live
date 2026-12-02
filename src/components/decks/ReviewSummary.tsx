import { ArrowRight, BookOpen, CalendarClock, Library, RotateCcw } from 'lucide-react';
import { Link } from 'react-router-dom';

import { Button, PrimaryAction } from '@/components/ui';
import { useSafeT } from '@/hooks/useSafeT';

export interface ReviewSummaryProps {
  totalCards: number;
  totalDue: number;
  queueDue: number;
  queueNew: number;
  queueTotal: number;
  onStartAllReview: () => void;
  onOpenSchedule: () => void;
  onOpenMistakes: () => void;
  onOpenLibrary: () => void;
  isScheduleActive?: boolean;
}

/**
 * Calm top summary for /flashcards showing real queue composition (due/new/total)
 * and one dominant action for the learner.
 */
export function ReviewSummary({
  totalCards,
  totalDue,
  queueDue,
  queueNew,
  queueTotal,
  onStartAllReview,
  onOpenSchedule,
  onOpenMistakes,
  onOpenLibrary,
  isScheduleActive = false,
}: ReviewSummaryProps) {
  const t = useSafeT();

  const hasDue = totalDue > 0;
  const hasQueued = queueTotal > 0;
  const hasCards = totalCards > 0;

  const headline = hasDue
    ? t('flashcards.reviewSection.dueHeadline', { count: totalDue })
    : hasQueued
      ? t('flashcards.reviewSection.newOnlyHeadline', { count: queueNew })
      : hasCards
        ? t('flashcards.reviewSection.caughtUpHeadline')
        : t('flashcards.reviewSection.emptyHeadline');

  const description = hasDue
    ? t('flashcards.reviewSection.dueDescription')
    : hasQueued
      ? t('flashcards.reviewSection.newOnlyDescription')
      : hasCards
        ? t('flashcards.reviewSection.caughtUpDescription')
        : t('flashcards.reviewSection.emptyDescription');

  return (
    <section
      aria-labelledby="review-summary-heading"
      className="rounded-lg border border-border bg-surface p-ds-6 shadow-xs sm:p-ds-8"
    >
      <div className="flex flex-col gap-ds-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 flex-1 space-y-ds-2">
          <p className="ds-caption font-semibold uppercase tracking-wide text-primary">
            {t('flashcards.reviewSection.summaryLabel')}
          </p>
          <h2 id="review-summary-heading" className="ds-section-title text-xl sm:text-2xl">
            {headline}
          </h2>
          <p className="ds-body max-w-2xl">{description}</p>

          {hasQueued && (
            <div className="flex flex-wrap items-center gap-ds-2 pt-ds-1">
              <span className="inline-flex items-center rounded-full border border-border-subtle bg-surface-elevated px-3 py-1 text-xs font-medium tabular-nums text-foreground">
                {t('flashcards.reviewSection.queueDue', { count: queueDue })}
              </span>
              <span className="inline-flex items-center rounded-full border border-border-subtle bg-surface-elevated px-3 py-1 text-xs font-medium tabular-nums text-foreground">
                {t('flashcards.reviewSection.queueNew', { count: queueNew })}
              </span>
              <span className="inline-flex items-center rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-semibold tabular-nums text-primary">
                {t('flashcards.reviewSection.queueTotal', { count: queueTotal })}
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-ds-2 sm:flex-row sm:flex-wrap sm:items-center">
          {hasQueued ? (
            <PrimaryAction
              onClick={onStartAllReview}
              icon={<RotateCcw className="h-4 w-4" aria-hidden="true" />}
              trailingIcon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
            >
              {hasDue
                ? t('flashcards.reviewSection.startReview')
                : t('flashcards.reviewSection.startNew')}
            </PrimaryAction>
          ) : !hasCards ? (
            <PrimaryAction
              onClick={onOpenLibrary}
              icon={<Library className="h-4 w-4" aria-hidden="true" />}
            >
              {t('flashcards.reviewSection.openLibrary')}
            </PrimaryAction>
          ) : (
            <PrimaryAction
              onClick={onOpenMistakes}
              variant="secondary"
              icon={<RotateCcw className="h-4 w-4" aria-hidden="true" />}
            >
              {t('flashcards.reviewSection.openMistakes')}
            </PrimaryAction>
          )}

          <div className="flex flex-wrap items-center gap-ds-2">
            {hasQueued && (
              <Button
                type="button"
                variant={isScheduleActive ? 'secondary' : 'outline'}
                onClick={onOpenSchedule}
                aria-pressed={isScheduleActive}
                className="min-h-11 rounded-md"
              >
                <CalendarClock className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t('flashcards.reviewSection.openSchedule')}</span>
              </Button>
            )}
            {!hasDue && (
              <Button asChild variant="outline" className="min-h-11 rounded-md">
                <Link to="/jlpt?tab=lessons">
                  <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t('flashcards.reviewSection.goToLessons')}</span>
                </Link>
              </Button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
