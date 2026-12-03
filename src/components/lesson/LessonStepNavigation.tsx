import React from 'react';
import { BookOpen, CheckCircle2, Edit3, Headphones, LockKeyhole } from 'lucide-react';
import { useSafeT } from '../../hooks/useSafeT';
import type { LessonStep } from '../../types/lesson';
import { isMondaiListeningStep } from '../../utils/lessonProgression';

interface LessonStepNavigationProps {
  steps: readonly LessonStep[];
  currentStepIdx: number;
  unlockedStepIdx: number;
  completedIds: readonly string[];
  isLessonCompleted: boolean;
  savingProgress: boolean;
  onJumpToStep: (idx: number) => void;
}

/**
 * Interactive horizontal step navigation strip with locked-step guards,
 * `aria-current="step"`, and >= 44px touch targets.
 */
export const LessonStepNavigation: React.FC<LessonStepNavigationProps> = ({
  steps,
  currentStepIdx,
  unlockedStepIdx,
  completedIds,
  isLessonCompleted,
  savingProgress,
  onJumpToStep,
}) => {
  const t = useSafeT();

  if (steps.length <= 1) return null;

  return (
    <nav
      aria-label={t('lessons.player.stepNavLabel')}
      className="scrollbar-none mt-2 flex items-center overflow-x-auto border-b border-border-subtle"
    >
      {steps.map((step, idx) => {
        const isActive = currentStepIdx === idx && !isLessonCompleted;
        const isPast = completedIds.includes(step.id) || isLessonCompleted;
        const isLocked = idx > unlockedStepIdx;
        const isMondai = isMondaiListeningStep(step);

        return (
          <button
            key={step.id}
            type="button"
            onClick={() => onJumpToStep(idx)}
            disabled={isLocked || savingProgress}
            aria-current={isActive ? 'step' : undefined}
            title={`${idx + 1}. ${step.title}`}
            className={`group relative flex min-h-11 shrink-0 items-center gap-1.5 border-b-2 px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-45 ${
              isActive
                ? isMondai
                  ? 'border-warning text-warning'
                  : 'border-primary text-primary'
                : isPast
                  ? 'border-transparent text-success hover:text-success/80'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <span className="flex items-center justify-center text-xs" aria-hidden="true">
              {isLocked ? (
                <LockKeyhole size={13} />
              ) : isPast && !isActive ? (
                <CheckCircle2 size={13} className="text-success" />
              ) : isMondai ? (
                <Headphones
                  size={13}
                  className={isActive ? 'text-warning' : 'text-muted-foreground'}
                />
              ) : step.type === 'learn' ? (
                <BookOpen size={13} />
              ) : step.type === 'practice' ? (
                <Edit3 size={13} />
              ) : (
                <CheckCircle2 size={13} />
              )}
            </span>
            <span className="max-w-[110px] truncate sm:max-w-[160px]">
              {step.title.replace(/\s*\(CD Audio\)/i, '')}
            </span>
          </button>
        );
      })}
    </nav>
  );
};
