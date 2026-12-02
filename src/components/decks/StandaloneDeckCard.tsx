import React, { useState } from 'react';
import { PresetSubDeck } from '../../data/presetDecks';
import { Button } from '../ui/Button';
import {
  Folder,
  FolderCheck,
  FolderPlus,
  ChevronDown,
  ChevronUp,
  Layers,
  Trash2,
  Plus,
  Check,
} from 'lucide-react';

export interface StandaloneDeckGroup {
  baseTitle: string;
  level: string;
  description: string;
  totalCards: number;
  parts: PresetSubDeck[];
}

interface StandaloneDeckCardProps {
  group: StandaloneDeckGroup;
  isAdmin?: boolean;
  userSubjectNames?: string[];
  isImporting?: boolean;
  onImportPart: (part: PresetSubDeck) => void;
  onImportAllParts: (group: StandaloneDeckGroup) => void;
  onAddNextPart: (group: StandaloneDeckGroup, nextPartNumber: number) => void;
  onDeletePart: (part: PresetSubDeck) => void;
  onDeleteGroup: (group: StandaloneDeckGroup) => void;
}

export const StandaloneDeckCard: React.FC<StandaloneDeckCardProps> = ({
  group,
  isAdmin = false,
  userSubjectNames = [],
  isImporting = false,
  onImportPart,
  onImportAllParts,
  onAddNextPart,
  onDeletePart,
  onDeleteGroup,
}) => {
  const [isPartsOpen, setIsPartsOpen] = useState(false);

  const nextPartNumber =
    group.parts.length > 0 ? Math.max(...group.parts.map((p) => p.partNumber || 1)) + 1 : 1;

  const isPartAdded = (part: PresetSubDeck) => {
    const cleanPartTitle = part.title.toLowerCase().trim();
    return userSubjectNames.some((name) => {
      const cleanUserSub = name.toLowerCase().trim();
      return (
        cleanUserSub === cleanPartTitle ||
        cleanUserSub.includes(cleanPartTitle) ||
        cleanPartTitle.includes(cleanUserSub)
      );
    });
  };

  const isGroupFullyAdded = group.parts.length > 0 && group.parts.every((p) => isPartAdded(p));

  return (
    <div className="group relative flex flex-col justify-between overflow-hidden rounded-lg border border-border-subtle bg-surface p-ds-6 transition-colors hover:border-primary/40">
      <div className="space-y-4">
        {/* Header Badge & Delete */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-success/25 bg-success/10 text-xl font-semibold text-success">
            ★
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-success/30 bg-success/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-success">
              {group.level || 'MUSTAQIL'}
            </span>
            {isAdmin && (
              <button
                type="button"
                onClick={() => onDeleteGroup(group)}
                className="flex min-h-11 min-w-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-danger/10 hover:text-danger"
                title="Butun albomni o'chirish"
                aria-label="Butun albomni o'chirish"
              >
                <Trash2 size={15} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Title & Description */}
        <div>
          <h4 className="ds-item-title transition-colors group-hover:text-primary">
            {group.baseTitle}
          </h4>
          <p className="ds-caption mt-1 line-clamp-2">
            {group.description || "Maxsus mustaqil kartochkalar to'plami."}
          </p>
        </div>

        {/* Card Count & Folders Toggle */}
        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <Layers size={14} className="text-primary" aria-hidden="true" />
            <span>{group.totalCards} ta kartochka</span>
          </div>

          <button
            type="button"
            onClick={() => setIsPartsOpen(!isPartsOpen)}
            aria-expanded={isPartsOpen}
            className="flex min-h-11 items-center gap-1.5 rounded-md border border-border bg-surface-elevated px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
          >
            <Folder size={14} aria-hidden="true" /> Jildlar ({group.parts.length}){' '}
            {isPartsOpen ? (
              <ChevronUp size={14} aria-hidden="true" />
            ) : (
              <ChevronDown size={14} aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Nested Jildlar / Parts Drawer */}
        {isPartsOpen && (
          <div className="max-h-72 space-y-3 overflow-y-auto rounded-md border border-border-subtle bg-surface-elevated p-3.5">
            <div className="flex items-center justify-between border-b border-border-subtle pb-2 text-xs font-semibold text-muted-foreground">
              <span className="flex items-center gap-1">
                Albom Jildlari ({group.parts.length} ta qism)
              </span>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => onAddNextPart(group, nextPartNumber)}
                  className="flex min-h-11 items-center gap-1 text-xs font-semibold text-primary hover:underline"
                >
                  <FolderPlus size={12} aria-hidden="true" /> + {nextPartNumber}-Qism
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2">
              {group.parts.map((part) => {
                const added = isPartAdded(part);
                return (
                  <div
                    key={part.id}
                    className={`flex items-center justify-between rounded-md border bg-surface p-2.5 transition-colors ${
                      added ? 'border-success/30 bg-success/5' : 'border-border-subtle'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="rounded-sm border border-success/20 bg-success/10 p-1.5 text-success">
                        {added ? (
                          <FolderCheck size={16} aria-hidden="true" />
                        ) : (
                          <Folder size={16} aria-hidden="true" />
                        )}
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <span className="block truncate text-xs font-semibold leading-tight text-foreground">
                          {part.title}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {part.cardCount || part.cards?.length || 0} ta card
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {added ? (
                        <span className="flex items-center gap-1 rounded-sm border border-success/25 bg-success/10 px-2 py-1 text-xs font-semibold text-success">
                          <Check size={11} aria-hidden="true" /> Qo'shilgan
                        </span>
                      ) : (
                        <Button
                          type="button"
                          onClick={() => onImportPart(part)}
                          disabled={isImporting}
                          className="min-h-11 rounded-md px-3 text-xs font-semibold"
                        >
                          <Plus size={11} aria-hidden="true" /> Qo'shish
                        </Button>
                      )}
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => onDeletePart(part)}
                          className="flex min-h-11 min-w-11 items-center justify-center rounded-md text-muted-foreground hover:text-danger"
                          title="Qismni o'chirish"
                          aria-label="Qismni o'chirish"
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Footer Main Action */}
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border-subtle pt-4">
        {isGroupFullyAdded ? (
          <div className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-md border border-success/25 bg-success/10 px-3 text-center text-xs font-semibold text-success">
            <FolderCheck size={15} aria-hidden="true" /> Barcha Qismlar Qo'shilgan
          </div>
        ) : (
          <Button
            type="button"
            onClick={() => onImportAllParts(group)}
            disabled={isImporting}
            className="min-h-11 flex-1 rounded-md text-xs font-semibold"
          >
            <Plus size={15} aria-hidden="true" /> To'plamlarimga Qo'shish ({group.totalCards} ta
            card)
          </Button>
        )}
        {isAdmin && (
          <button
            type="button"
            onClick={() => onAddNextPart(group, nextPartNumber)}
            className="flex min-h-11 shrink-0 items-center gap-1 rounded-md border border-border bg-surface-elevated px-3 text-xs font-semibold text-foreground transition-colors hover:border-primary/40"
            title={`Yangi ${nextPartNumber}-Qismni yuklash`}
          >
            <FolderPlus size={14} className="text-primary" aria-hidden="true" /> + Qism
          </button>
        )}
      </div>
    </div>
  );
};
