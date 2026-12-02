import { RotateCcw, Sparkles, Trophy } from 'lucide-react';

import { Button, PrimaryAction } from '@/components/ui';
import { useSafeT } from '@/hooks/useSafeT';

export interface StudySessionSummaryProps {
  reviewedCount: number;
  totalXpEarned: number;
  milestoneBonusXp: number;
  milestoneBadge: string | null;
  onStudyAgain: () => void;
  onClose: () => void;
  onGoToDashboard?: () => void;
}

/**
 * Calm finished-state summary showing real reviewed card count, XP earned, milestone bonus,
 * and safe return/restart controls.
 */
export function StudySessionSummary({
  reviewedCount,
  totalXpEarned,
  milestoneBonusXp,
  milestoneBadge,
  onStudyAgain,
  onClose,
  onGoToDashboard,
}: StudySessionSummaryProps) {
  const t = useSafeT();

  return (
    <div className="w-full max-w-md space-y-ds-6 rounded-lg border border-border bg-surface p-ds-6 text-center shadow-md sm:p-ds-8">
      <div
        className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-gold/15 text-gold"
        aria-hidden="true"
      >
        <Trophy className="h-8 w-8" />
      </div>

      <div className="space-y-ds-2">
        <h2 id="study-session-title" className="ds-section-title text-2xl">
          {t('flashcards.session.finishedTitle')}
        </h2>
        <p className="ds-body">
          {t('flashcards.session.finishedSummary', {
            count: reviewedCount,
            xp: totalXpEarned,
          })}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-ds-4 rounded-md border border-border-subtle bg-surface-elevated p-ds-4 text-center">
        <div>
          <span className="ds-caption block uppercase">{t('flashcards.session.reviewedStat')}</span>
          <span className="mt-1 block text-xl font-semibold tabular-nums text-foreground">
            {reviewedCount}
          </span>
        </div>
        <div>
          <span className="ds-caption block uppercase text-primary">
            {t('flashcards.session.xpStat')}
          </span>
          <span className="mt-1 block text-xl font-semibold tabular-nums text-primary">
            +{totalXpEarned} XP
          </span>
        </div>
      </div>

      {milestoneBonusXp > 0 && (
        <div className="rounded-md border border-warning/30 bg-warning/10 p-ds-3 text-center">
          <div className="flex items-center justify-center gap-ds-2 text-sm font-semibold text-warning">
            <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t('flashcards.session.milestoneBonus', { xp: milestoneBonusXp })}</span>
          </div>
          {milestoneBadge && <p className="ds-caption mt-1 text-foreground/80">{milestoneBadge}</p>}
        </div>
      )}

      <div className="flex flex-col gap-ds-2 sm:flex-row">
        <Button
          type="button"
          variant="outline"
          onClick={onStudyAgain}
          className="min-h-12 flex-1 rounded-md"
        >
          <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t('flashcards.session.studyAgain')}</span>
        </Button>
        <PrimaryAction onClick={onClose} fullWidthOnMobile={false} className="flex-1">
          {t('flashcards.session.finish')}
        </PrimaryAction>
      </div>

      {onGoToDashboard && (
        <Button
          type="button"
          variant="ghost"
          onClick={onGoToDashboard}
          className="min-h-11 w-full rounded-md text-xs text-muted-foreground"
        >
          {t('flashcards.session.goToDashboard')}
        </Button>
      )}
    </div>
  );
}
