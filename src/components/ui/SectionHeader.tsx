import * as React from 'react';

import { cn } from '@/lib/utils';

export interface SectionHeaderProps {
  id?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  headingLevel?: 'h2' | 'h3';
  className?: string;
}

/**
 * Calm editorial section header with optional description and right-aligned action slot.
 */
export function SectionHeader({
  id,
  title,
  description,
  action,
  headingLevel = 'h2',
  className,
}: SectionHeaderProps) {
  const Heading = headingLevel;

  return (
    <div className={cn('flex flex-wrap items-baseline justify-between gap-ds-3', className)}>
      <div className="min-w-0 flex-1 space-y-ds-1">
        <Heading id={id} className="ds-section-title break-words">
          {title}
        </Heading>
        {description && <p className="ds-body">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
