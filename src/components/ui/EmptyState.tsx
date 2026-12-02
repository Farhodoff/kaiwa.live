import * as React from 'react';
import { Inbox } from 'lucide-react';

import { useSafeT } from '@/hooks/useSafeT';
import { cn } from '@/lib/utils';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title?: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  compact?: boolean;
  className?: string;
}

/**
 * Calm empty state using canonical elevated surface and subtle border tokens.
 */
export function EmptyState({
  icon,
  title,
  description,
  action,
  compact = false,
  className,
}: EmptyStateProps) {
  const t = useSafeT();
  const resolvedTitle = title ?? t('common.emptyTitle');

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-lg border border-border-subtle bg-surface-elevated/60 text-center',
        compact ? 'gap-ds-2 px-ds-4 py-ds-6' : 'gap-ds-3 px-ds-6 py-ds-10',
        className,
      )}
    >
      <div
        className="flex h-11 w-11 items-center justify-center rounded-full bg-surface text-muted-foreground shadow-xs"
        aria-hidden="true"
      >
        {icon ?? <Inbox className="h-5 w-5" />}
      </div>
      <div className="max-w-md space-y-1">
        <p className="ds-item-title">{resolvedTitle}</p>
        {description && <p className="ds-body">{description}</p>}
      </div>
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}
