import React from 'react';
import { X } from 'lucide-react';
import { useSafeT } from '../../hooks/useSafeT';
import type { Lesson } from '../../types/lesson';
import { LessonStepNavigation } from './LessonStepNavigation';

interface LessonPlayerHeaderProps {
  lesson: Lesson;
  currentStepIdx: number;
  totalSteps: number;
  unlockedStepIdx: number;
  completedIds: readonly string[];
  progressPercentage: number;
  isLessonCompleted: boolean;
  savingProgress: boolean;
  showFurigana: boolean;
  onToggleFurigana: () => void;
  onJumpToStep: (idx: number) => void;
  onExit: () => void;
  exitButtonRef?: React.RefObject<HTMLButtonElement>;
}

/**
 * Sticky lesson player top bar showing exit action, lesson title,
 * furigana preference, progress bar, and step navigation pills.
 */
export const LessonPlayerHeader: React.FC<LessonPlayerHeaderProps> = ({
  lesson,
  currentStepIdx,
  totalSteps,
  unlockedStepIdx,
  completedIds,
  progressPercentage,
  isLessonCompleted,
  savingProgress,
  showFurigana,
  onToggleFurigana,
  onJumpToStep,
  onExit,
  exitButtonRef,
}) => {
  const t = useSafeT();
  const clampedProgress = Math.min(100, Math.max(0, progressPercentage));

  return (
    <header className="z-20 shrink-0 border-b border-border-subtle bg-surface/95 px-3.5 py-2.5 pt-[max(env(safe-area-inset-top),0.75rem)] backdrop-blur-xl sm:px-4 sm:py-3">
      <div className="mx-auto flex max-w-4xl items-center justify-between gap-2.5 sm:gap-4 xl:max-w-5xl 2xl:max-w-6xl 3xl:max-w-7xl">
        {/* Left: Exit & Title */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <button
            ref={exitButtonRef}
            type="button"
            onClick={onExit}
            className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md border border-border-subtle bg-surface text-muted-foreground transition-colors hover:bg-surface-elevated hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            title={t('lessons.player.exit')}
            aria-label={t('lessons.player.exit')}
          >
            <X size={18} aria-hidden="true" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-[11px] font-semibold text-primary sm:text-xs">
                {lesson.language === 'ja' ? `JLPT ${lesson.level}` : `English ${lesson.level}`}
              </span>
              {lesson.unitTitle && (
                <span className="hidden truncate text-xs font-medium text-muted-foreground sm:inline">
                  · {lesson.unitTitle}
                </span>
              )}
            </div>
            <h1 className="truncate text-xs font-bold text-foreground sm:text-sm md:text-base">
              {lesson.title}
            </h1>
          </div>
        </div>

        {/* Right: Furigana Toggle & Step Counter */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {lesson.language === 'ja' && (
            <button
              type="button"
              onClick={onToggleFurigana}
              className={`flex min-h-11 items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                showFurigana
                  ? 'border-primary/40 bg-primary/10 text-primary hover:bg-primary/15'
                  : 'border-border-subtle bg-surface-elevated text-muted-foreground hover:text-foreground'
              }`}
              title={
                showFurigana ? t('lessons.player.furiganaHide') : t('lessons.player.furiganaShow')
              }
              aria-pressed={showFurigana}
            >
              <span className="font-mono text-[11px] font-bold" aria-hidden="true">
                振
              </span>
              <span className="hidden sm:inline">
                {showFurigana ? t('lessons.player.furiganaOn') : t('lessons.player.furiganaOff')}
              </span>
              <span className="sm:hidden">{showFurigana ? 'ON' : 'OFF'}</span>
            </button>
          )}

          {!isLessonCompleted && (
            <div className="text-right">
              <div className="text-[11px] font-medium text-muted-foreground">
                {t('lessons.player.stepLabel')}
              </div>
              <div className="text-xs font-semibold tabular-nums text-foreground">
                {currentStepIdx + 1} / {totalSteps}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Progress Line */}
      <div
        role="progressbar"
        aria-valuenow={clampedProgress}
        aria-valuemin={0}
        aria-valuemax={100}
        className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-surface-elevated"
      >
        <div
          className="h-full bg-primary transition-all duration-300 ease-out"
          style={{ width: `${clampedProgress}%` }}
        />
      </div>

      <LessonStepNavigation
        steps={lesson.steps}
        currentStepIdx={currentStepIdx}
        unlockedStepIdx={unlockedStepIdx}
        completedIds={completedIds}
        isLessonCompleted={isLessonCompleted}
        savingProgress={savingProgress}
        onJumpToStep={onJumpToStep}
      />
    </header>
  );
};
