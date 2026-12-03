import React from 'react';
import { Headphones } from 'lucide-react';
import { useSafeT } from '../../../hooks/useSafeT';
import type { UnitTabConfig } from './lessonCatalogConfig';

interface LessonUnitTabsProps {
  unitTabs: readonly UnitTabConfig[];
  selectedUnit: string;
  onSelectUnit: (unitId: string) => void;
}

/**
 * Accessible unit filter strip that wraps cleanly on desktop and scrolls horizontally on narrow screens
 * without causing page-level horizontal overflow.
 */
export const LessonUnitTabs: React.FC<LessonUnitTabsProps> = ({
  unitTabs,
  selectedUnit,
  onSelectUnit,
}) => {
  const t = useSafeT();

  return (
    <div
      role="group"
      aria-label={t('lessons.catalog.unitGroupLabel')}
      className="scrollbar-none flex min-w-0 max-w-full flex-nowrap items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
    >
      <button
        type="button"
        onClick={() => onSelectUnit('all')}
        aria-pressed={selectedUnit === 'all'}
        className={`flex min-h-11 shrink-0 cursor-pointer touch-manipulation select-none items-center rounded-md px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
          selectedUnit === 'all'
            ? 'bg-primary text-primary-foreground shadow-xs'
            : 'border border-border-subtle bg-surface text-muted-foreground hover:bg-surface-elevated hover:text-foreground'
        }`}
      >
        {t('lessons.catalog.allUnits')}
      </button>

      {unitTabs.map((tab) => {
        const isActive = selectedUnit === tab.id;
        const minnaUnitMatch = tab.id.match(/^ja-minna-u(\d+)$/);
        const advancedUnitMatch = tab.id.match(/^ja-n[123]-u(\d+)$/);
        const label = tab.isListening
          ? t('lessons.catalog.listeningUnit')
          : minnaUnitMatch
            ? t('lessons.catalog.unitLessonRange', {
                start: (Number(minnaUnitMatch[1]) - 1) * 5 + 1,
                end: Number(minnaUnitMatch[1]) * 5,
              })
            : advancedUnitMatch
              ? t('lessons.catalog.unitSection', { number: Number(advancedUnitMatch[1]) })
              : tab.title;

        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onSelectUnit(isActive ? 'all' : tab.id)}
            aria-pressed={isActive}
            className={`flex min-h-11 shrink-0 cursor-pointer touch-manipulation select-none items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              isActive
                ? 'bg-primary text-primary-foreground shadow-xs'
                : 'border border-border-subtle bg-surface text-muted-foreground hover:bg-surface-elevated hover:text-foreground'
            }`}
          >
            {tab.isListening && <Headphones size={14} aria-hidden="true" />}
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
};
