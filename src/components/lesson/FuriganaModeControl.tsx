import React from 'react';
import type { FuriganaMode } from '../jlpt/FuriganaText';

interface FuriganaModeControlProps {
  mode: FuriganaMode;
  onChange: (mode: FuriganaMode) => void;
}

/**
 * Shared accessible Furigana display mode switcher (always / hover / never).
 */
export const FuriganaModeControl: React.FC<FuriganaModeControlProps> = ({ mode, onChange }) => {
  return (
    <div
      role="group"
      aria-label="Furigana"
      className="flex shrink-0 items-center rounded-md border border-border-subtle bg-surface-elevated p-0.5 text-xs font-medium"
    >
      <button
        type="button"
        onClick={() => onChange('always')}
        aria-pressed={mode === 'always'}
        className={`min-h-11 rounded-sm px-2.5 text-[11px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-1px] focus-visible:outline-primary ${
          mode === 'always'
            ? 'bg-background text-foreground shadow-xs'
            : 'text-muted-foreground hover:text-foreground'
        }`}
        title="Barcha furiganani ko'rsatish"
      >
        振 ON
      </button>
      <button
        type="button"
        onClick={() => onChange('hover')}
        aria-pressed={mode === 'hover'}
        className={`min-h-11 rounded-sm px-2.5 text-[11px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-1px] focus-visible:outline-primary ${
          mode === 'hover'
            ? 'bg-background text-foreground shadow-xs'
            : 'text-muted-foreground hover:text-foreground'
        }`}
        title="Faqat ustiga borganda ko'rsatish"
      >
        👁 Hover
      </button>
      <button
        type="button"
        onClick={() => onChange('never')}
        aria-pressed={mode === 'never'}
        className={`min-h-11 rounded-sm px-2.5 text-[11px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-1px] focus-visible:outline-primary ${
          mode === 'never'
            ? 'bg-background text-foreground shadow-xs'
            : 'text-muted-foreground hover:text-foreground'
        }`}
        title="Furiganani yashirish"
      >
        OFF
      </button>
    </div>
  );
};
