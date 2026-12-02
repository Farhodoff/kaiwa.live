import React from 'react';
import { useSafeT } from '../../../hooks/useSafeT';
import { JLPT_LEVELS, LEVEL_CONFIGS, type JlptLevel } from './lessonCatalogConfig';

interface LessonLevelSelectorProps {
  activeLevel: JlptLevel;
  onSelectLevel: (level: JlptLevel) => void;
}

/**
 * Accessible JLPT level selector using canonical surface/primary tokens and >= 44px touch targets.
 */
export const LessonLevelSelector: React.FC<LessonLevelSelectorProps> = ({
  activeLevel,
  onSelectLevel,
}) => {
  const t = useSafeT();

  return (
    <div
      role="group"
      aria-label={t('lessons.catalog.levelGroupLabel')}
      className="scrollbar-none flex max-w-full touch-pan-x items-center gap-1.5 overflow-x-auto rounded-lg border border-border-subtle bg-surface-elevated p-1.5 sm:w-fit"
    >
      {JLPT_LEVELS.map((lvl) => {
        const cfg = LEVEL_CONFIGS[lvl];
        const isActive = activeLevel === lvl;
        return (
          <button
            key={lvl}
            type="button"
            onClick={() => onSelectLevel(lvl)}
            aria-pressed={isActive}
            className={`flex min-h-11 shrink-0 cursor-pointer touch-manipulation select-none items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:px-3.5 sm:text-sm ${
              isActive
                ? 'border border-border-subtle bg-surface text-foreground shadow-xs'
                : 'text-muted-foreground hover:bg-surface/60 hover:text-foreground'
            }`}
          >
            <span className="sm:hidden">{cfg.name}</span>
            <span className="hidden sm:inline">{cfg.tabLabel}</span>
            <span
              className={`hidden rounded-sm px-1.5 py-0.5 text-[10px] font-bold sm:inline ${
                isActive ? 'bg-primary/10 text-primary' : 'bg-surface text-muted-foreground'
              }`}
            >
              {cfg.name}
            </span>
          </button>
        );
      })}
    </div>
  );
};
