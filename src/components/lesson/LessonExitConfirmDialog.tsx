import React, { useEffect, useRef } from 'react';
import { useSafeT } from '../../hooks/useSafeT';

interface LessonExitConfirmDialogProps {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * Accessible confirmation modal shown when exiting an unfinished test or practice step
 * with unsaved answers. Traps keyboard focus and restores focus on cancel.
 */
export const LessonExitConfirmDialog: React.FC<LessonExitConfirmDialogProps> = ({
  open,
  onCancel,
  onConfirm,
}) => {
  const t = useSafeT();
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);
  const confirmBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    cancelBtnRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
        return;
      }

      if (e.key === 'Tab') {
        const focusables = [cancelBtnRef.current, confirmBtnRef.current].filter(
          (el): el is HTMLButtonElement => Boolean(el),
        );
        if (focusables.length < 2) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div className="backdrop-blur-xs fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="lesson-exit-dialog-title"
        aria-describedby="lesson-exit-dialog-desc"
        className="w-full max-w-md space-y-4 rounded-xl border border-border bg-surface p-6 shadow-lg"
      >
        <div className="space-y-2">
          <h2 id="lesson-exit-dialog-title" className="ds-section-title text-foreground">
            {t('lessons.player.exitConfirmTitle')}
          </h2>
          <p id="lesson-exit-dialog-desc" className="ds-body text-muted-foreground">
            {t('lessons.player.exitConfirmDescription')}
          </p>
        </div>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            ref={cancelBtnRef}
            type="button"
            onClick={onCancel}
            className="min-h-11 rounded-md border border-border-subtle bg-surface-elevated px-4 text-sm font-semibold text-foreground transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {t('lessons.player.stayInLesson')}
          </button>
          <button
            ref={confirmBtnRef}
            type="button"
            onClick={onConfirm}
            className="min-h-11 rounded-md bg-danger px-4 text-sm font-semibold text-destructive-foreground transition-colors hover:bg-danger/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {t('lessons.player.confirmExit')}
          </button>
        </div>
      </div>
    </div>
  );
};
