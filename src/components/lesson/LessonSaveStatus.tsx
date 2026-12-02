import React from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';
import { useSafeT } from '../../hooks/useSafeT';

interface LessonSaveStatusProps {
  message: string;
  onRetry?: () => void;
  disabled?: boolean;
}

/**
 * Non-blocking inline alert banner for step persistence failures with a >= 44px retry trigger.
 */
export const LessonSaveStatus: React.FC<LessonSaveStatusProps> = ({
  message,
  onRetry,
  disabled = false,
}) => {
  const t = useSafeT();

  if (!message) return null;

  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-2 border-t border-danger/30 bg-danger/10 px-4 py-2.5 text-sm text-danger"
    >
      <div className="flex min-w-0 items-center gap-2">
        <AlertCircle size={16} className="shrink-0" aria-hidden="true" />
        <span className="font-medium">{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          disabled={disabled}
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-md border border-danger/30 bg-surface px-3.5 text-xs font-semibold text-danger transition-colors hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
        >
          <RotateCcw size={14} aria-hidden="true" />
          <span>{t('lessons.player.retrySave')}</span>
        </button>
      )}
    </div>
  );
};
