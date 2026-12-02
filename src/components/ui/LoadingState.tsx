import { Loader2 } from 'lucide-react';

import Skeleton from '@/components/ui/Skeleton';
import { useSafeT } from '@/hooks/useSafeT';
import { cn } from '@/lib/utils';

export interface LoadingStateProps {
  label?: string;
  variant?: 'spinner' | 'skeleton' | 'inline';
  lines?: number;
  className?: string;
}

/**
 * Accessible loading state supporting spinner, inline, and skeleton layouts.
 */
export function LoadingState({
  label,
  variant = 'spinner',
  lines = 3,
  className,
}: LoadingStateProps) {
  const t = useSafeT();
  const resolvedLabel = label ?? t('common.loading');

  if (variant === 'inline') {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label={resolvedLabel}
        className={cn('inline-flex items-center gap-ds-2 text-sm text-muted-foreground', className)}
      >
        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" aria-hidden="true" />
        <span>{resolvedLabel}</span>
      </div>
    );
  }

  if (variant === 'skeleton') {
    const count = Math.max(1, Math.min(lines, 8));
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label={resolvedLabel}
        className={cn('space-y-ds-3', className)}
      >
        {Array.from({ length: count }).map((_, index) => (
          <Skeleton
            key={index}
            className={cn('h-12 w-full rounded-md', index === count - 1 && count > 1 && 'w-3/4')}
          />
        ))}
        <span className="sr-only">{resolvedLabel}</span>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={resolvedLabel}
      className={cn(
        'flex min-h-[12rem] flex-col items-center justify-center gap-ds-3 text-center',
        className,
      )}
    >
      <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />
      <p className="ds-body">{resolvedLabel}</p>
    </div>
  );
}
