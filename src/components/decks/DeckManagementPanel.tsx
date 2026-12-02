import { Book, Download, FileText, Plus, ShieldAlert, Sparkles, Upload } from 'lucide-react';
import { Link } from 'react-router-dom';

import { Button } from '@/components/ui';
import { useLanguage } from '@/context/LanguageContext';
import { useSafeT } from '@/hooks/useSafeT';

export interface DeckManagementPanelProps {
  onAddSubject: () => void;
  onOpenDocGenerator: () => void;
  onOpenAIGenerator: () => void;
  onOpenExtractor: () => void;
  onOpenImport: () => void;
  onExportAnki: () => void;
  onOpenCleaner: () => void;
}

/**
 * Secondary admin-only flashcard management drawer. Kept visually subordinate to learner review flow.
 */
export function DeckManagementPanel({
  onAddSubject,
  onOpenDocGenerator,
  onOpenAIGenerator,
  onOpenExtractor,
  onOpenImport,
  onExportAnki,
  onOpenCleaner,
}: DeckManagementPanelProps) {
  const { language } = useLanguage();
  const t = useSafeT();
  const isJa = language === 'ja';

  return (
    <details className="rounded-lg border border-border-subtle bg-surface">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-ds-4 py-ds-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <span>{t('flashcards.admin.manageCards')}</span>
        <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
      </summary>
      <div className="flex flex-wrap items-center gap-ds-2 border-t border-border-subtle p-ds-4">
        <Button type="button" onClick={onAddSubject} className="min-h-11 rounded-md text-xs">
          <Plus size={16} aria-hidden="true" />
          <span>{t('flashcards.createDeck')}</span>
        </Button>

        <Button asChild variant="outline" className="min-h-11 rounded-md text-xs">
          <Link to="/flashcards/new">
            <Plus size={16} aria-hidden="true" />
            <span>{t('flashcards.addManual')}</span>
          </Link>
        </Button>

        <Button
          type="button"
          variant="outline"
          onClick={onOpenDocGenerator}
          className="min-h-11 rounded-md border-gold/40 bg-gold/10 text-xs text-foreground hover:bg-gold/20"
        >
          <Sparkles size={15} className="text-gold" aria-hidden="true" />
          <span>{isJa ? 'AIノート要約' : 'AI Konspekt & Quiz'}</span>
        </Button>

        <Button
          type="button"
          variant="outline"
          onClick={onOpenAIGenerator}
          className="min-h-11 rounded-md text-xs text-primary"
        >
          <Book size={15} aria-hidden="true" />
          <span>{isJa ? 'AI自動生成' : 'AI Generator'}</span>
        </Button>

        <Button
          type="button"
          variant="ghost"
          onClick={onOpenExtractor}
          className="min-h-11 rounded-md text-xs text-muted-foreground"
        >
          <FileText size={15} aria-hidden="true" />
          <span>{isJa ? '単語抽出' : 'Extractor'}</span>
        </Button>

        <Button
          type="button"
          variant="ghost"
          onClick={onOpenImport}
          className="min-h-11 rounded-md text-xs text-muted-foreground"
        >
          <Upload size={15} aria-hidden="true" />
          <span>Import</span>
        </Button>

        <Button
          type="button"
          variant="ghost"
          onClick={onExportAnki}
          className="min-h-11 rounded-md text-xs text-muted-foreground"
        >
          <Download size={15} aria-hidden="true" />
          <span>Anki Eksport</span>
        </Button>

        <Button
          type="button"
          variant="outline"
          onClick={onOpenCleaner}
          className="min-h-11 rounded-md border-danger/30 bg-danger/10 text-xs text-danger hover:bg-danger/20"
        >
          <ShieldAlert size={15} aria-hidden="true" />
          <span>Admin Cleaner</span>
        </Button>
      </div>
    </details>
  );
}
