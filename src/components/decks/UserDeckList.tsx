import {
  Archive,
  ArchiveRestore,
  Book,
  CheckSquare,
  FolderArchive,
  Library,
  Plus,
  Square,
  Trash2,
} from 'lucide-react';

import DeckCard from '@/components/decks/DeckCard';
import { Button, EmptyState, SegmentedControl } from '@/components/ui';
import { useSafeT } from '@/hooks/useSafeT';
import { PresetDeck } from '@/data/presetDecks';
import { Flashcard, Subject } from '@/types';
import { getDeckFlashcards } from '@/utils/flashcardScope';
import { isDue } from '@/utils/srs';

export interface UserDeckListProps {
  subjects: Subject[];
  flashcards: Flashcard[];
  subTab: 'active' | 'archived';
  onSubTabChange: (tab: 'active' | 'archived') => void;
  selectedSubjectIds: string[];
  onToggleSelect: (id: string) => void;
  onToggleSelectAll: () => void;
  onBatchArchive: (archive: boolean) => void;
  onBatchDelete: () => void;
  onToggleArchive: (subject: Subject) => void;
  onDeleteSubject: (subject: Subject) => void;
  onStudy: (subjectId: string) => void;
  onAIGenerate: (subjectId: string) => void;
  onPopulatePreset: (preset: PresetDeck) => void;
  onExploreFolders: (preset: PresetDeck) => void;
  findPresetForSubject: (subject: Subject) => PresetDeck | undefined;
  onOpenLibrary: () => void;
  onCreateDeck: () => void;
  isAdmin: boolean;
  gridClassName: string;
}

/**
 * Active & archived user decks list with accessible status filter, optional multi-select batch tools,
 * and clean empty states.
 */
export function UserDeckList({
  subjects,
  flashcards,
  subTab,
  onSubTabChange,
  selectedSubjectIds,
  onToggleSelect,
  onToggleSelectAll,
  onBatchArchive,
  onBatchDelete,
  onToggleArchive,
  onDeleteSubject,
  onStudy,
  onAIGenerate,
  onPopulatePreset,
  onExploreFolders,
  findPresetForSubject,
  onOpenLibrary,
  onCreateDeck,
  isAdmin,
  gridClassName,
}: UserDeckListProps) {
  const t = useSafeT();
  const activeSubjects = subjects.filter((s) => !s.isArchived);
  const archivedSubjects = subjects.filter((s) => !!s.isArchived);
  const currentList = subTab === 'active' ? activeSubjects : archivedSubjects;
  const now = new Date();

  return (
    <div className="space-y-ds-6">
      <div className="flex flex-wrap items-center justify-between gap-ds-3 border-b border-border-subtle pb-ds-4">
        <SegmentedControl<'active' | 'archived'>
          ariaLabel={t('flashcards.decks.filterLabel')}
          value={subTab}
          onChange={onSubTabChange}
          options={[
            {
              value: 'active',
              label: t('flashcards.decks.activeTab'),
              badge: <span className="ds-caption tabular-nums">{activeSubjects.length}</span>,
            },
            {
              value: 'archived',
              label: t('flashcards.decks.archivedTab'),
              badge: <span className="ds-caption tabular-nums">{archivedSubjects.length}</span>,
            },
          ]}
        />

        {currentList.length > 0 && (
          <div className="flex flex-wrap items-center gap-ds-2">
            <Button
              type="button"
              variant="outline"
              onClick={onToggleSelectAll}
              className="min-h-11 rounded-md text-xs font-semibold"
            >
              {selectedSubjectIds.length === currentList.length && currentList.length > 0 ? (
                <CheckSquare className="h-4 w-4 text-primary" aria-hidden="true" />
              ) : (
                <Square className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{t('flashcards.decks.selectAll')}</span>
            </Button>

            {selectedSubjectIds.length > 0 && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onBatchArchive(subTab === 'active')}
                  className="min-h-11 rounded-md border-warning/30 bg-warning/10 text-xs font-semibold text-warning hover:bg-warning/20"
                >
                  {subTab === 'active' ? (
                    <Archive className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <ArchiveRestore className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>
                    {subTab === 'active'
                      ? t('flashcards.decks.archiveCount', { count: selectedSubjectIds.length })
                      : t('flashcards.decks.restoreCount', { count: selectedSubjectIds.length })}
                  </span>
                </Button>

                <Button
                  type="button"
                  variant="destructive"
                  onClick={onBatchDelete}
                  className="min-h-11 rounded-md text-xs font-semibold"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {t('flashcards.decks.deleteCount', { count: selectedSubjectIds.length })}
                  </span>
                </Button>
              </>
            )}
          </div>
        )}
      </div>

      {currentList.length === 0 ? (
        <EmptyState
          icon={
            subTab === 'archived' ? (
              <FolderArchive className="h-6 w-6" />
            ) : (
              <Book className="h-6 w-6" />
            )
          }
          title={
            subTab === 'archived'
              ? t('flashcards.decks.emptyArchivedTitle')
              : t('flashcards.decks.emptyActiveTitle')
          }
          description={
            subTab === 'archived'
              ? t('flashcards.decks.emptyArchivedDesc')
              : t('flashcards.decks.emptyActiveDesc')
          }
          action={
            subTab === 'active' ? (
              <div className="flex flex-wrap justify-center gap-ds-3">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={onOpenLibrary}
                  className="min-h-11 rounded-md"
                >
                  <Library className="h-4 w-4" aria-hidden="true" />
                  <span>{t('flashcards.decks.openLibrary')}</span>
                </Button>
                {isAdmin && (
                  <Button type="button" onClick={onCreateDeck} className="min-h-11 rounded-md">
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>{t('flashcards.decks.createDeck')}</span>
                  </Button>
                )}
              </div>
            ) : undefined
          }
        />
      ) : (
        <div className={gridClassName}>
          {currentList.map((subject) => {
            const deckCards = getDeckFlashcards(flashcards, subjects, subject.id);
            const dueCards = subject.isArchived ? [] : deckCards.filter((card) => isDue(card, now));
            const masteredCount = deckCards.filter(
              (card) => (card.repetitions ?? 0) >= 2 && (card.interval ?? 0) >= 3,
            ).length;
            const matchingPreset = findPresetForSubject(subject);

            return (
              <DeckCard
                key={subject.id}
                subject={subject}
                cardCount={deckCards.length}
                dueCount={dueCards.length}
                masteredCount={masteredCount}
                isSelected={selectedSubjectIds.includes(subject.id)}
                onToggleSelect={() => onToggleSelect(subject.id)}
                onToggleArchive={() => onToggleArchive(subject)}
                onDelete={() => onDeleteSubject(subject)}
                canManage={isAdmin}
                onAIGenerate={() => {
                  if (isAdmin) onAIGenerate(subject.id);
                }}
                onStudy={subject.isArchived ? undefined : () => onStudy(subject.id)}
                onPopulatePreset={
                  matchingPreset ? () => onPopulatePreset(matchingPreset) : undefined
                }
                onExploreFolders={
                  matchingPreset ? () => onExploreFolders(matchingPreset) : undefined
                }
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
