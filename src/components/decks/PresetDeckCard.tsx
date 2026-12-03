import React, { useState, useEffect } from 'react';
import { PresetDeck } from '../../data/presetDecks';
import { Button } from '../ui/Button';
import {
  ShieldAlert,
  Plus,
  Check,
  Trash2,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Folder,
  FolderCheck,
  FolderPlus,
  ExternalLink,
} from 'lucide-react';
import { PresetDeckService, DeckPart } from '../../services/PresetDeckService';
import { useLanguage } from '../../context/LanguageContext';

interface PresetDeckCardProps {
  deck: PresetDeck;
  isAdded?: boolean;
  isAdmin?: boolean;
  userSubjectNames?: string[];
  onImport: (deck: PresetDeck) => void;
  onImportPart?: (part: DeckPart) => void;
  onRemove?: (deck: PresetDeck) => void;
  onAdminAudit?: (deck: PresetDeck) => void;
  onAdminAddNextPart?: (deck: PresetDeck, nextPartNumber: number) => void;
  onOpenFolderExplorer?: (deck: PresetDeck, parts: DeckPart[]) => void;
  onUpgradeClick?: () => void;
}

export const PresetDeckCard: React.FC<PresetDeckCardProps> = ({
  deck,
  isAdded = false,
  isAdmin = false,
  userSubjectNames = [],
  onImport,
  onImportPart,
  onRemove,
  onAdminAudit,
  onAdminAddNextPart,
  onOpenFolderExplorer,
}) => {
  const { language } = useLanguage();
  const isJa = language === 'ja';
  const [isPartsOpen, setIsPartsOpen] = useState(false);
  const [parts, setParts] = useState<DeckPart[]>([]);
  const [loadingParts, setLoadingParts] = useState(false);

  useEffect(() => {
    if (isPartsOpen && parts.length === 0) {
      setLoadingParts(true);
      PresetDeckService.getDeckParts(deck, 100)
        .then((loadedParts) => {
          setParts(loadedParts);
          setLoadingParts(false);
        })
        .catch(() => setLoadingParts(false));
    }
  }, [isPartsOpen, deck, parts.length]);

  const nextPartNumber = parts.length > 0 ? Math.max(...parts.map((p) => p.partNumber)) + 1 : 1;

  return (
    <div
      className={`group relative flex flex-col justify-between overflow-hidden rounded-lg border bg-surface p-ds-6 transition-colors ${
        isAdded ? 'border-success/40 bg-success/5' : 'border-border-subtle hover:border-primary/40'
      }`}
    >
      {isAdded && (
        <div className="absolute right-3 top-3 flex items-center gap-1 rounded-full border border-success/25 bg-success/10 px-2.5 py-1 text-xs font-semibold text-success">
          <Check size={12} aria-hidden="true" /> {isJa ? '保存済み' : 'Saqlangan'}
        </div>
      )}

      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <span className="rounded-md bg-surface-elevated p-2.5 text-2xl">{deck.icon}</span>
          <div className="min-w-0">
            <span className="inline-block rounded-sm border border-border-subtle bg-surface-elevated px-2 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">
              {deck.level}
            </span>
            <h3 className="ds-item-title mt-1 break-words">{deck.title}</h3>
          </div>
        </div>

        <p className="ds-caption line-clamp-2">{deck.description}</p>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <BookOpen size={14} className="text-primary" aria-hidden="true" />
            <span>
              {deck.cardCount} {isJa ? '枚のカード' : 'ta kartochka'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setIsPartsOpen(!isPartsOpen)}
            aria-expanded={isPartsOpen}
            className="flex min-h-11 items-center gap-1.5 rounded-md border border-primary/25 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/20"
          >
            <Folder size={14} aria-hidden="true" /> {isJa ? 'フォルダ' : 'Jildlar'} (
            {parts.length > 0 ? parts.length : '...'}){' '}
            {isPartsOpen ? (
              <ChevronUp size={14} aria-hidden="true" />
            ) : (
              <ChevronDown size={14} aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Expandable Parts Folder Drawer */}
        {isPartsOpen && (
          <div className="max-h-72 space-y-3 overflow-y-auto rounded-md border border-border-subtle bg-surface-elevated p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-2 text-xs font-semibold text-muted-foreground">
              <span className="flex items-center gap-1">
                {isJa ? 'レベル別単語集（各100語）' : 'Jildlar Kolleksiyasi (100 tadan)'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenFolderExplorer && onOpenFolderExplorer(deck, parts)}
                  className="flex min-h-11 items-center gap-1 text-xs font-semibold text-info hover:underline"
                >
                  <ExternalLink size={12} aria-hidden="true" />{' '}
                  {isJa ? 'すべて見る' : 'Barchasini Ochish'}
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => onAdminAddNextPart && onAdminAddNextPart(deck, nextPartNumber)}
                    className="flex min-h-11 items-center gap-1 text-xs font-semibold text-primary hover:underline"
                  >
                    <FolderPlus size={12} aria-hidden="true" /> + {nextPartNumber}-Qism
                  </button>
                )}
              </div>
            </div>

            {loadingParts ? (
              <p className="py-3 text-center text-xs text-muted-foreground">
                {isJa ? '読み込み中...' : 'Jildlar yuklanmoqda...'}
              </p>
            ) : parts.length === 0 ? (
              <p className="py-3 text-center text-xs text-muted-foreground">
                {isJa ? 'フォルダがありません' : 'Jildlar mavjud emas'}
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2">
                {parts.map((part) => {
                  const isPartAdded = userSubjectNames.some((name) => {
                    const cleanUserSub = name.toLowerCase().trim();
                    const cleanPartTitle = part.title.toLowerCase().trim();
                    return (
                      cleanUserSub === cleanPartTitle ||
                      cleanUserSub.includes(cleanPartTitle) ||
                      cleanPartTitle.includes(cleanUserSub)
                    );
                  });
                  return (
                    <div
                      key={part.id}
                      className={`flex items-center justify-between gap-2 rounded-md border bg-surface p-2.5 transition-colors ${
                        part.isCustomAdminPart
                          ? 'border-warning/30 bg-warning/5'
                          : isPartAdded
                            ? 'border-success/30 bg-success/5'
                            : 'border-border-subtle'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div
                          className={`rounded-sm border p-1.5 ${
                            part.isCustomAdminPart
                              ? 'border-warning/30 bg-warning/15 text-warning'
                              : 'border-primary/20 bg-primary/10 text-primary'
                          }`}
                        >
                          {isPartAdded ? (
                            <FolderCheck size={16} aria-hidden="true" />
                          ) : (
                            <Folder size={16} aria-hidden="true" />
                          )}
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          <span className="block truncate text-xs font-semibold leading-tight text-foreground">
                            {part.title}
                          </span>
                          {part.isCustomAdminPart && (
                            <span className="rounded-sm bg-warning/10 px-1 text-[10px] font-semibold text-warning">
                              Admin Jildi
                            </span>
                          )}
                        </div>
                      </div>

                      {isPartAdded ? (
                        <span className="flex shrink-0 items-center gap-1 rounded-sm border border-success/25 bg-success/10 px-2 py-1 text-xs font-semibold text-success">
                          <Check size={12} aria-hidden="true" /> {isJa ? '保存済み' : 'Saqlangan'}
                        </span>
                      ) : (
                        <Button
                          type="button"
                          onClick={() => (onImportPart ? onImportPart(part) : onImport(deck))}
                          className="min-h-11 shrink-0 rounded-md px-3 text-xs font-semibold"
                        >
                          {isJa ? '+ 追加' : "+ Qo'shish"}
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="mt-4 space-y-2 border-t border-border-subtle pt-4">
        {isAdmin && (
          <Button
            type="button"
            variant="outline"
            onClick={() => onAdminAudit && onAdminAudit(deck)}
            className="min-h-11 w-full rounded-md border-danger/30 bg-danger/10 text-xs font-semibold text-danger hover:bg-danger/20"
          >
            <ShieldAlert size={14} aria-hidden="true" /> Admin Tekshirish va Saralash
          </Button>
        )}

        {isAdded ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => onRemove && onRemove(deck)}
            className="min-h-11 w-full rounded-md border-danger/30 text-xs font-semibold text-danger hover:bg-danger/10"
          >
            <Trash2 size={14} aria-hidden="true" />{' '}
            {isJa ? '- マイ単語帳から削除' : "- Mening to'plamimdan o'chirish"}
          </Button>
        ) : (
          <Button
            type="button"
            onClick={() => onImport(deck)}
            className="min-h-11 w-full rounded-md text-xs font-semibold"
          >
            <Plus size={14} aria-hidden="true" />{' '}
            {isJa ? '+ マイ単語帳に追加' : "+ Mening to'plamimga qo'shish"}
          </Button>
        )}
      </div>
    </div>
  );
};
