import React, { useEffect, useMemo, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Trophy,
  Zap,
  ArrowRight,
  Home,
  Layers,
  AlertCircle,
  Calendar,
  BarChart3,
  RotateCcw,
} from 'lucide-react';
import { Lesson, UserLessonProgress } from '../../types/lesson';
import { LessonService } from '../../services/LessonService';
import { SpacedRepetitionEngine } from '../../services/SpacedRepetitionEngine';
import { useTelegramWebApp } from '../../hooks/useTelegramWebApp';
import { useSafeT } from '../../hooks/useSafeT';

interface LessonCompletionViewProps {
  lesson: Lesson;
  userId?: string;
  scoreData?: {
    score: number;
    total: number;
    percentage: number;
  };
  progress?: UserLessonProgress | null;
  newCardsCount?: number;
  mistakesCount?: number;
  awardedXp?: number;
  onExit: () => void;
  onReviewLesson?: () => void;
}

export const LessonCompletionView: React.FC<LessonCompletionViewProps> = ({
  lesson,
  userId,
  scoreData,
  progress,
  newCardsCount = 0,
  mistakesCount = 0,
  awardedXp = 0,
  onExit,
  onReviewLesson,
}) => {
  const navigate = useNavigate();
  const nextLesson = LessonService.getNextLesson(lesson.id);
  const { haptics } = useTelegramWebApp();
  const t = useSafeT();
  const headingRef = useRef<HTMLHeadingElement | null>(null);

  const reviewItem = useMemo(() => {
    return SpacedRepetitionEngine.getLessonReviewItem(userId || 'guest', lesson.id);
  }, [userId, lesson.id]);

  useEffect(() => {
    haptics.notification('success');
    headingRef.current?.focus();
  }, []);

  const handleContinue = () => {
    if (nextLesson) {
      navigate(`/lesson/${nextLesson.id}`);
    } else {
      onExit();
    }
  };

  const flashcardsHref = `/flashcards?cardLang=${lesson.language === 'ja' ? 'ja' : 'en'}`;

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-1 py-4 text-center duration-300 animate-in fade-in sm:px-4 sm:py-8">
      <div
        aria-hidden="true"
        className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-warning/30 bg-warning/10 text-warning"
      >
        <Trophy size={30} />
      </div>

      {/* Title & Subtitle */}
      <div className="space-y-2">
        <span className="text-xs font-semibold text-primary">
          {lesson.language === 'ja'
            ? `JLPT ${lesson.level || 'N3'}`
            : `English ${lesson.level || 'B2'}`}
        </span>
        <h1 ref={headingRef} tabIndex={-1} className="ds-page-title text-foreground outline-none">
          {t('lessons.completion.title')}
        </h1>
        <p className="ds-body">{t('lessons.completion.subtitle', { title: lesson.title })}</p>
      </div>

      {/* Summary metrics */}
      <div className="grid grid-cols-3 divide-x divide-border-subtle rounded-lg border border-border-subtle bg-surface py-4">
        <div className="space-y-1 px-2">
          <div className="text-[11px] font-medium text-muted-foreground">
            {t('lessons.completion.overallResult')}
          </div>
          <div className="text-base font-bold tabular-nums text-primary sm:text-lg">
            {scoreData ? `${scoreData.score}/${scoreData.total} (${scoreData.percentage}%)` : '—'}
          </div>
        </div>

        <div className="space-y-1 px-2">
          <div className="text-[11px] font-medium text-muted-foreground">
            {t('lessons.completion.stepsLabel')}
          </div>
          <div className="text-base font-bold tabular-nums text-foreground sm:text-lg">
            {lesson.steps.length}/{lesson.steps.length}
          </div>
        </div>

        <div className="space-y-1 px-2">
          <div className="text-[11px] font-medium text-muted-foreground">
            {t('lessons.completion.xpLabel')}
          </div>
          <div className="flex items-center justify-center gap-1 text-base font-bold text-warning sm:text-lg">
            <Zap size={14} aria-hidden="true" />
            <span>+{awardedXp} XP</span>
          </div>
        </div>
      </div>

      {progress?.stepResults && (
        <section className="text-left" aria-label={t('lessons.completion.stepBreakdownTitle')}>
          <h2 className="ds-section-title mb-2">{t('lessons.completion.stepBreakdownTitle')}</h2>
          <dl className="divide-y divide-border-subtle rounded-lg border border-border-subtle bg-surface px-4">
            {lesson.steps.map((step) => {
              const result = progress.stepResults?.[step.id];
              return (
                <div key={step.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <dt className="min-w-0 break-words text-foreground">{step.title}</dt>
                  <dd className="shrink-0 font-semibold tabular-nums text-foreground">
                    {step.type === 'learn'
                      ? t('lessons.completion.learnedLabel')
                      : result
                        ? `${result.score}/${result.total} · ${result.percentage}%`
                        : '—'}
                  </dd>
                </div>
              );
            })}
          </dl>
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            {t('lessons.completion.aggregateHint')}
          </p>
        </section>
      )}

      {/* Automated SRS & Learning Signals Notice */}
      <div className="space-y-2.5 text-left">
        {newCardsCount > 0 && (
          <div className="flex items-center gap-3 rounded-lg border border-success/25 bg-success/10 p-3.5 text-success">
            <div className="shrink-0 rounded-md bg-success/15 p-2 text-success" aria-hidden="true">
              <Layers size={18} />
            </div>
            <div className="min-w-0 text-xs">
              <div className="font-bold">
                {t('lessons.completion.newCardsAdded', { count: newCardsCount })}
              </div>
              <div className="text-muted-foreground">
                {t('lessons.completion.srsScheduledHint')}
              </div>
            </div>
          </div>
        )}

        {mistakesCount > 0 && (
          <div className="flex items-center gap-3 rounded-lg border border-warning/25 bg-warning/10 p-3.5 text-warning">
            <div className="shrink-0 rounded-md bg-warning/15 p-2 text-warning" aria-hidden="true">
              <AlertCircle size={18} />
            </div>
            <div className="min-w-0 text-xs">
              <div className="font-bold">
                {t('lessons.completion.mistakesRecorded', { count: mistakesCount })}
              </div>
              <div className="text-muted-foreground">{t('lessons.completion.mistakesHint')}</div>
            </div>
          </div>
        )}

        {reviewItem && (
          <div className="flex items-center gap-3 rounded-lg border border-primary/25 bg-primary/10 p-3.5 text-primary">
            <div className="shrink-0 rounded-md bg-primary/15 p-2 text-primary" aria-hidden="true">
              <Calendar size={18} />
            </div>
            <div className="min-w-0 text-xs">
              <div className="font-bold">
                {t('lessons.completion.reviewDueTitle', {
                  date: reviewItem.dueDate,
                  interval: reviewItem.interval,
                })}
              </div>
              <div className="text-muted-foreground">
                {t('lessons.completion.reviewDueHint', {
                  percentage: reviewItem.quizScorePercentage,
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="space-y-3 pt-2">
        {nextLesson ? (
          <button
            type="button"
            onClick={handleContinue}
            className="flex min-h-12 w-full cursor-pointer touch-manipulation select-none items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span>{t('lessons.completion.nextLesson')}</span>
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        ) : (
          <div className="space-y-3">
            <div className="rounded-lg border border-border-subtle bg-surface-elevated p-4 text-xs text-muted-foreground">
              {t('lessons.completion.moduleCompleted')}
            </div>
            <button
              type="button"
              onClick={onExit}
              className="flex min-h-12 w-full cursor-pointer touch-manipulation select-none items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <Home size={16} aria-hidden="true" />
              <span>{t('lessons.completion.backToCatalog')}</span>
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Link
            to={flashcardsHref}
            className="flex min-h-11 items-center justify-center gap-2 rounded-md border border-border-subtle bg-surface px-4 text-xs font-semibold text-foreground transition-colors hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Layers size={14} aria-hidden="true" />
            <span>{t('lessons.completion.reviewCardsAction')}</span>
          </Link>

          <Link
            to="/progress"
            className="flex min-h-11 items-center justify-center gap-2 rounded-md border border-border-subtle bg-surface px-4 text-xs font-semibold text-foreground transition-colors hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <BarChart3 size={14} aria-hidden="true" />
            <span>{t('lessons.completion.viewResultsAction')}</span>
          </Link>

          <Link
            to="/"
            className="flex min-h-11 items-center justify-center gap-2 rounded-md border border-border-subtle bg-surface px-4 text-xs font-semibold text-foreground transition-colors hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Home size={14} aria-hidden="true" />
            <span>{t('lessons.completion.backToDashboard')}</span>
          </Link>

          {onReviewLesson ? (
            <button
              type="button"
              onClick={onReviewLesson}
              className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md border border-border-subtle bg-surface px-4 text-xs font-semibold text-foreground transition-colors hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>{t('lessons.completion.reviewLessonAction')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onExit}
              className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md border border-border-subtle bg-surface px-4 text-xs font-semibold text-foreground transition-colors hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <Home size={14} aria-hidden="true" />
              <span>{t('lessons.completion.backToCatalog')}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
