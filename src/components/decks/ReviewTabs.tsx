import { AlertCircle, Calendar, Layers, Library } from 'lucide-react';

import { Tabs, TabOption } from '@/components/ui';
import { useSafeT } from '@/hooks/useSafeT';

export type ReviewTab = 'my' | 'library' | 'srs' | 'mistakes';

export interface ReviewTabsProps {
  activeTab: ReviewTab;
  onChange: (tab: ReviewTab) => void;
  myDecksCount: number;
  libraryCount: number;
}

export const REVIEW_TABS_ID_PREFIX = 'flashcards-review';

/**
 * Semantic WAI-ARIA tab strip synchronized with the /flashcards?tab=... URL query parameter.
 */
export function ReviewTabs({ activeTab, onChange, myDecksCount, libraryCount }: ReviewTabsProps) {
  const t = useSafeT();

  const options: TabOption<ReviewTab>[] = [
    {
      value: 'my',
      label: t('flashcards.myDecks'),
      icon: <Layers className="h-4 w-4" />,
      badge: myDecksCount,
    },
    {
      value: 'library',
      label: t('flashcards.library'),
      icon: <Library className="h-4 w-4" />,
      badge: libraryCount,
    },
    {
      value: 'srs',
      label: t('flashcards.tabs.schedule'),
      icon: <Calendar className="h-4 w-4" />,
    },
    {
      value: 'mistakes',
      label: t('flashcards.tabs.mistakes'),
      icon: <AlertCircle className="h-4 w-4" />,
    },
  ];

  return (
    <Tabs
      idPrefix={REVIEW_TABS_ID_PREFIX}
      ariaLabel={t('flashcards.tabs.ariaLabel')}
      options={options}
      value={activeTab}
      onChange={onChange}
    />
  );
}
