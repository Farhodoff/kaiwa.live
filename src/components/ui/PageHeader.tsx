import * as React from 'react';
import { ChevronLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

import { useSafeT } from '@/hooks/useSafeT';
import { cn } from '@/lib/utils';

export interface PageHeaderProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  eyebrow?: React.ReactNode;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  backTo?: string;
  backLabel?: string;
  titleLevel?: 1 | 2;
  className?: string;
}

/**
 * Canonical page header for mobile-first editorial screens.
 * Keeps hierarchy calm with optional eyebrow, subtitle, localized back navigation, and action slots.
 */
export function PageHeader({
  title,
  subtitle,
  eyebrow,
  badge,
  actions,
  backTo,
  backLabel,
  titleLevel = 1,
  className,
}: PageHeaderProps) {
  const t = useSafeT();
  const resolvedBackLabel = backLabel?.trim() || t('common.back');

  return (
    <header className={cn('space-y-ds-3', className)}>
      {backTo && (
        <Link
          to={backTo}
          aria-label={resolvedBackLabel}
          className="inline-flex min-h-11 items-center gap-ds-2 rounded-md pr-ds-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{resolvedBackLabel}</span>
        </Link>
      )}
      <div className="flex flex-col gap-ds-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 flex-1 space-y-ds-2">
          {eyebrow && <p className="ds-caption font-medium text-primary">{eyebrow}</p>}
          {titleLevel === 1 ? (
            <h1 className="ds-page-title break-words">{title}</h1>
          ) : (
            <h2 className="ds-page-title break-words">{title}</h2>
          )}
          {subtitle && <p className="ds-body max-w-2xl">{subtitle}</p>}
        </div>
        {(badge || actions) && (
          <div className="flex shrink-0 flex-wrap items-center gap-ds-2 self-start sm:self-end">
            {badge}
            {actions}
          </div>
        )}
      </div>
    </header>
  );
}
