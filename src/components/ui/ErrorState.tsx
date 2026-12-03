import * as React from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { useSafeT } from '@/hooks/useSafeT';
import { cn } from '@/lib/utils';

export interface ErrorStateProps {
  title?: React.ReactNode;
  description?: React.ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  action?: React.ReactNode;
  compact?: boolean;
  className?: string;
}

/**
 * Accessible error state using canonical danger tokens and a >= 44px retry trigger.
 */
export function ErrorState({
  title,
  description,
  onRetry,
  retryLabel,
  action,
  compact = false,
  className,
}: ErrorStateProps) {
  const t = useSafeT();
  const resolvedTitle = title ?? t('common.error');
  const resolvedRetryLabel = retryLabel ?? t('common.retry');

  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-start gap-ds-3 rounded-lg border border-danger/30 bg-danger/10 text-foreground',
        compact ? 'p-ds-4' : 'p-ds-6',
        className,
      )}
    >
      <div className="flex items-start gap-ds-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
        <div className="min-w-0 space-y-1">
          <p className="ds-item-title text-danger">{resolvedTitle}</p>
          {description && <p className="ds-body text-foreground/85">{description}</p>}
        </div>
      </div>
      {(onRetry || action) && (
        <div className="flex flex-wrap items-center gap-2 pl-8">
          {onRetry && (
            <Button
              type="button"
              variant="outline"
              onClick={onRetry}
              className="min-h-11 rounded-md border-danger/30 bg-surface text-foreground hover:bg-surface-elevated"
            >
              <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{resolvedRetryLabel}</span>
            </Button>
          )}
          {action}
        </div>
      )}
    </div>
  );
}
