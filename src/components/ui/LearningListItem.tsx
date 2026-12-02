import * as React from 'react';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

import { cn } from '@/lib/utils';

export type LearningListItemStatus = 'default' | 'active' | 'completed' | 'warning' | 'danger';

export interface LearningListItemProps {
  title: React.ReactNode;
  description?: React.ReactNode;
  meta?: React.ReactNode;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
  status?: LearningListItemStatus;
  to?: string;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}

const statusAccentMap: Record<LearningListItemStatus, string> = {
  default: 'text-foreground',
  active: 'text-primary',
  completed: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
};

/**
 * Quiet editorial list row for Bugun → Takrorlash → Dars → Tinglash → Natija flows.
 * Avoids heavy card borders in favor of clean spacing, optional leading indicator, and >= 44px height.
 */
export function LearningListItem({
  title,
  description,
  meta,
  leading,
  trailing,
  status = 'default',
  to,
  onClick,
  disabled = false,
  className,
}: LearningListItemProps) {
  const isInteractive = Boolean((to || onClick) && !disabled);
  const resolvedTrailing =
    trailing ??
    (isInteractive ? (
      <ChevronRight
        className="h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary"
        aria-hidden="true"
      />
    ) : null);

  const inner = (
    <>
      {leading && <div className="flex shrink-0 items-center">{leading}</div>}
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className={cn('ds-item-title break-words', statusAccentMap[status])}>{title}</span>
          {meta && <span className="ds-caption shrink-0 tabular-nums">{meta}</span>}
        </div>
        {description && <p className="ds-body break-words">{description}</p>}
      </div>
      {resolvedTrailing && <div className="flex shrink-0 items-center">{resolvedTrailing}</div>}
    </>
  );

  const baseClasses = cn(
    'group flex min-h-14 w-full min-w-0 items-center gap-ds-3 rounded-md px-ds-3 py-ds-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
    isInteractive && 'hover:bg-surface-elevated/80',
    disabled && 'pointer-events-none opacity-50',
    className,
  );

  if (to && !disabled) {
    return (
      <Link to={to} className={baseClasses}>
        {inner}
      </Link>
    );
  }

  if (onClick) {
    return (
      <button type="button" onClick={onClick} disabled={disabled} className={baseClasses}>
        {inner}
      </button>
    );
  }

  return <div className={baseClasses}>{inner}</div>;
}
