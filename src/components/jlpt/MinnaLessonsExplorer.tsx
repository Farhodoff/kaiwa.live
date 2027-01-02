import {
  CanonicalLessonService,
  type PublishedLessonMetadata,
} from '../../services/CanonicalLessonService';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { useStudyData } from '../../context/StudyPlannerContext';
import { useSafeT } from '../../hooks/useSafeT';
import { LessonService } from '../../services/LessonService';
import type { AdminLessonLevel } from '../../services/AdminLessonService';
import { Lesson } from '../../types/lesson';
import { EmptyState } from '../ui/EmptyState';
import { ErrorState } from '../ui/ErrorState';
import { LoadingState } from '../ui/LoadingState';
import { PageHeader } from '../ui/PageHeader';
import { SegmentedControl } from '../ui/SegmentedControl';
import { ContinueLessonPanel } from './lessons/ContinueLessonPanel';
import { LessonCatalogItem } from './lessons/LessonCatalogItem';
import { LessonLevelSelector } from './lessons/LessonLevelSelector';
import { LessonUnitTabs } from './lessons/LessonUnitTabs';
import {
  buildLessonProgressMap,
  getLessonsForJlptLevel,
  hasListeningPractice,
  isValidJlptLevel,
  LEVEL_CONFIGS,
  resolveScenarioId,
  selectContinueLesson,
  UNIT_TABS_BY_LEVEL,
  type JlptLevel,
  type LessonCatalogStatusFilter,
} from './lessons/lessonCatalogConfig';

interface MinnaLessonsExplorerProps {
  initialLevel?: 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
  hideLevelSwitcher?: boolean;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export type { JlptLevel };

const VALID_STATUS_FILTERS: readonly LessonCatalogStatusFilter[] = [
  'all',
  'not-started',
  'in-progress',
  'completed',
];

const parseStatusFilter = (raw: string | null): LessonCatalogStatusFilter => {
  return raw && VALID_STATUS_FILTERS.includes(raw as LessonCatalogStatusFilter)
    ? (raw as LessonCatalogStatusFilter)
    : 'all';
};

export const MinnaLessonsExplorer: React.FC<MinnaLessonsExplorerProps> = ({
  initialLevel,
  hideLevelSwitcher = false,
  loading = false,
  error = null,
  onRetry,
}) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useStudyData();
  const t = useSafeT();

  const urlLevelRaw = searchParams.get('level')?.toLowerCase();
  const urlUnitRaw = searchParams.get('unit') || 'all';
  const urlQueryRaw = searchParams.get('q') || '';
  const urlStatusRaw = parseStatusFilter(searchParams.get('status'));
  const initialLower = initialLevel?.toLowerCase();

  const resolveActiveLevel = useCallback((): JlptLevel => {
    if (isValidJlptLevel(initialLower)) return initialLower;
    if (isValidJlptLevel(urlLevelRaw)) return urlLevelRaw;
    return 'n5';
  }, [initialLower, urlLevelRaw]);

  const [activeLevel, setActiveLevel] = useState<JlptLevel>(resolveActiveLevel);
  const [selectedUnit, setSelectedUnit] = useState<string>(urlUnitRaw);
  const [statusFilter, setStatusFilter] = useState<LessonCatalogStatusFilter>(urlStatusRaw);
  const [searchQuery, setSearchQuery] = useState<string>(urlQueryRaw);
  const [customLessons, setCustomLessons] = useState<Lesson[]>([]);
  const [customLessonsLoading, setCustomLessonsLoading] = useState(false);
  const [customLessonsError, setCustomLessonsError] = useState('');

  useEffect(() => {
    const nextLevel = resolveActiveLevel();
    setActiveLevel((prev) => (prev === nextLevel ? prev : nextLevel));
  }, [resolveActiveLevel]);

  useEffect(() => {
    const validUnitIds = new Set(UNIT_TABS_BY_LEVEL[activeLevel].map((tab) => tab.id));
    const normalizedUnit =
      urlUnitRaw === 'all' || validUnitIds.has(urlUnitRaw) ? urlUnitRaw : 'all';
    setSelectedUnit(normalizedUnit);
  }, [activeLevel, urlUnitRaw]);

  useEffect(() => {
    setStatusFilter(urlStatusRaw);
  }, [urlStatusRaw]);

  useEffect(() => {
    setSearchQuery(urlQueryRaw);
  }, [urlQueryRaw]);

  const loadCustomLessons = useCallback(async () => {
    setCustomLessonsLoading(true);
    setCustomLessonsError('');
    try {
      setCustomLessons(
        await LessonService.loadPublishedCustomLessons(
          activeLevel.toUpperCase() as AdminLessonLevel,
        ),
      );
    } catch (loadError) {
      setCustomLessons([]);
      setCustomLessonsError(
        loadError instanceof Error ? loadError.message : 'Yangi darslar yuklanmadi.',
      );
    } finally {
      setCustomLessonsLoading(false);
    }
  }, [activeLevel]);

  useEffect(() => {
    void loadCustomLessons();
  }, [loadCustomLessons]);

  const [publishedMetadata, setPublishedMetadata] = useState<{
    level: JlptLevel;
    rows: PublishedLessonMetadata[];
  }>();

  useEffect(() => {
    let active = true;
    const lessonIds = getLessonsForJlptLevel(activeLevel).map((lesson) => lesson.id);
    void CanonicalLessonService.listPublishedMetadata(lessonIds)
      .then((rows) => {
        if (active) setPublishedMetadata({ level: activeLevel, rows });
      })
      .catch(() => {
        // Retain the loaded catalog when offline.
      });
    return () => {
      active = false;
    };
  }, [activeLevel]);

  const currentLessons: Lesson[] = useMemo(() => {
    const overrides = new Map(
      (publishedMetadata?.level === activeLevel ? publishedMetadata.rows : []).map((row) => [
        row.lesson_id,
        row,
      ]),
    );
    const canonical = getLessonsForJlptLevel(activeLevel).map((lesson) => {
      const override = overrides.get(lesson.id);
      return override
        ? { ...lesson, title: override.title, description: override.description }
        : lesson;
    });
    const merged = [...canonical, ...customLessons];
    return Array.from(new Map(merged.map((lesson) => [lesson.id, lesson])).values());
  }, [activeLevel, customLessons, publishedMetadata]);

  const currentUnitTabs = UNIT_TABS_BY_LEVEL[activeLevel];

  const lessonProgressMap = useMemo(
    () => buildLessonProgressMap(currentLessons, user?.id || '', LessonService),
    [currentLessons, user?.id],
  );

  const completedCount = useMemo(
    () => Object.values(lessonProgressMap).filter((p) => p.completed).length,
    [lessonProgressMap],
  );

  const continueLesson = useMemo(
    () => selectContinueLesson(currentLessons, lessonProgressMap),
    [currentLessons, lessonProgressMap],
  );

  const filteredLessons = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    return currentLessons.filter((lesson) => {
      if (selectedUnit !== 'all') {
        if (selectedUnit === 'mondai_listening') {
          if (!hasListeningPractice(lesson)) return false;
        } else if (lesson.unitId !== selectedUnit) {
          return false;
        }
      }

      if (statusFilter !== 'all') {
        const itemStatus = lessonProgressMap[lesson.id]?.status;
        if (itemStatus !== statusFilter) return false;
      }

      if (query) {
        const inTitle = lesson.title.toLowerCase().includes(query);
        const inDesc = lesson.description.toLowerCase().includes(query);
        const inSubtitle =
          lesson.steps[0]?.learnData?.subtitle?.toLowerCase().includes(query) || false;
        const inGrammar = lesson.steps[0]?.learnData?.grammarRules?.some((rule) =>
          `${rule.pattern} ${rule.meaning}`.toLowerCase().includes(query),
        );
        return (
          inTitle || inDesc || inSubtitle || inGrammar || String(lesson.lessonNumber) === query
        );
      }

      return true;
    });
  }, [currentLessons, selectedUnit, statusFilter, lessonProgressMap, searchQuery]);

  const cfg = LEVEL_CONFIGS[activeLevel];
  const totalLessons = currentLessons.length;
  const progressRatio =
    totalLessons > 0 ? Math.min(100, Math.round((completedCount / totalLessons) * 100)) : 0;

  const updateUrlParams = useCallback(
    (
      updates: {
        level?: JlptLevel;
        unit?: string;
        status?: LessonCatalogStatusFilter;
        q?: string;
      },
      replace = false,
    ) => {
      const next = new URLSearchParams(searchParams);
      if (updates.level !== undefined) {
        next.set('level', updates.level);
      }
      if (updates.unit !== undefined) {
        if (updates.unit === 'all') next.delete('unit');
        else next.set('unit', updates.unit);
      }
      if (updates.status !== undefined) {
        if (updates.status === 'all') next.delete('status');
        else next.set('status', updates.status);
      }
      if (updates.q !== undefined) {
        if (!updates.q.trim()) next.delete('q');
        else next.set('q', updates.q);
      }
      setSearchParams(next, { replace });
    },
    [searchParams, setSearchParams],
  );

  const handleSelectLevel = (level: JlptLevel) => {
    setActiveLevel(level);
    setSelectedUnit('all');
    setStatusFilter('all');
    setSearchQuery('');
    updateUrlParams({ level, unit: 'all', status: 'all', q: '' });
  };

  const handleSelectUnit = (unitId: string) => {
    setSelectedUnit(unitId);
    updateUrlParams({ unit: unitId });
  };

  const handleSelectStatus = (nextStatus: LessonCatalogStatusFilter) => {
    setStatusFilter(nextStatus);
    updateUrlParams({ status: nextStatus });
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    updateUrlParams({ q: value }, true);
  };

  const handleClearFilters = () => {
    setSearchQuery('');
    setSelectedUnit('all');
    setStatusFilter('all');
    updateUrlParams({ unit: 'all', status: 'all', q: '' });
  };

  const statusOptions = useMemo(
    () =>
      [
        { value: 'all', label: t('lessons.catalog.statusAll') },
        { value: 'not-started', label: t('lessons.catalog.statusNotStarted') },
        { value: 'in-progress', label: t('lessons.catalog.statusInProgress') },
        { value: 'completed', label: t('lessons.catalog.statusCompleted') },
      ] as const,
    [t],
  );

  const hasActiveFilters =
    Boolean(searchQuery.trim()) || selectedUnit !== 'all' || statusFilter !== 'all';

  return (
    <div className="space-y-ds-5 animate-in fade-in">
      {!hideLevelSwitcher && (
        <>
          <PageHeader
            eyebrow={t('lessons.catalog.pageEyebrow')}
            title={t('lessons.catalog.pageTitle')}
            subtitle={t('lessons.catalog.pageDescription')}
            badge={cfg.name}
            backTo="/"
          />
          <LessonLevelSelector activeLevel={activeLevel} onSelectLevel={handleSelectLevel} />
        </>
      )}

      {error ? (
        <ErrorState
          title={t('common.error')}
          description={error}
          onRetry={onRetry}
          retryLabel={t('common.retry')}
        />
      ) : loading ? (
        <LoadingState variant="skeleton" lines={5} label={t('common.loading')} />
      ) : (
        <>
          {customLessonsError && (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-foreground">
              <span>{customLessonsError} Kanonik darslar ishlashda davom etadi.</span>
              <button
                type="button"
                className="font-bold text-primary"
                onClick={() => void loadCustomLessons()}
              >
                Qayta urinish
              </button>
            </div>
          )}
          {customLessonsLoading && (
            <p className="text-xs text-muted-foreground">Admin darslari yuklanmoqda…</p>
          )}
          {/* Course Progress Summary */}
          <div className="flex flex-col gap-2 rounded-lg border border-border-subtle bg-surface-elevated px-ds-4 py-ds-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-sm bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">
                {cfg.name}
              </span>
              <span className="truncate text-xs font-semibold text-foreground">
                {t(cfg.subLabelKey)}
              </span>
              <span className="text-xs text-muted-foreground">
                ·{' '}
                {t('lessons.catalog.progressSummary', {
                  completed: completedCount,
                  total: totalLessons,
                })}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-2.5">
              <div
                role="progressbar"
                aria-valuenow={progressRatio}
                aria-valuemin={0}
                aria-valuemax={100}
                className="h-1.5 w-28 overflow-hidden rounded-full bg-surface sm:w-40"
              >
                <div
                  className="h-full rounded-full bg-primary transition-all duration-300"
                  style={{ width: `${progressRatio}%` }}
                />
              </div>
              <span className="min-w-[36px] text-right text-xs font-semibold tabular-nums text-muted-foreground">
                {progressRatio}%
              </span>
            </div>
          </div>

          {/* Focused Continue / Next Lesson Panel */}
          {!hasActiveFilters && (
            <ContinueLessonPanel
              lesson={continueLesson}
              progress={continueLesson ? lessonProgressMap[continueLesson.id] : undefined}
              allCompleted={currentLessons.length > 0 && completedCount === currentLessons.length}
              onStartLesson={(lessonId) => navigate(`/lesson/${lessonId}`)}
            />
          )}

          {/* Unit Filter Tabs, Status Filter & Search */}
          <div className="space-y-3">
            <div className="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
              <LessonUnitTabs
                unitTabs={currentUnitTabs}
                selectedUnit={selectedUnit}
                onSelectUnit={handleSelectUnit}
              />

              <div className="relative w-full shrink-0 xl:w-64">
                <Search
                  size={15}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                />
                <input
                  type="text"
                  aria-label={t('lessons.catalog.searchLabel')}
                  value={searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  placeholder={t('lessons.catalog.searchPlaceholder')}
                  className="min-h-11 w-full rounded-md border border-border bg-surface py-2 pl-9 pr-11 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => handleSearchChange('')}
                    aria-label={t('lessons.catalog.clearSearch')}
                    className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-elevated hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            <SegmentedControl
              options={statusOptions}
              value={statusFilter}
              onChange={handleSelectStatus}
              ariaLabel={t('lessons.catalog.statusFilterLabel')}
            />
          </div>

          <p aria-live="polite" className="text-sm text-muted-foreground">
            {t('lessons.catalog.lessonCount', { count: filteredLessons.length })}
          </p>

          {/* Lessons Grid — keeps 2xl:grid-cols-4 3xl:grid-cols-5 for UltrawideLayoutIntegrity */}
          {filteredLessons.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 3xl:grid-cols-5">
              {filteredLessons.map((lesson) => (
                <LessonCatalogItem
                  key={lesson.id}
                  lesson={lesson}
                  level={activeLevel}
                  progress={lessonProgressMap[lesson.id]}
                  hasListening={hasListeningPractice(lesson)}
                  scenarioId={resolveScenarioId(activeLevel, lesson)}
                  onStartLesson={(lessonId) => navigate(`/lesson/${lessonId}`)}
                  onOpenListening={(lessonId) => navigate(`/lesson/${lessonId}?step=mondai`)}
                  onOpenSpeaking={(scenarioId) =>
                    navigate(
                      scenarioId
                        ? `/speaking-coach?lang=ja&scenario=${scenarioId}`
                        : '/speaking-coach?lang=ja',
                    )
                  }
                />
              ))}
            </div>
          ) : (
            <EmptyState
              title={t('lessons.catalog.emptyTitle')}
              description={t('lessons.catalog.emptyDescription')}
              action={
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="min-h-11 rounded-md border border-border bg-surface px-4 text-sm font-semibold text-foreground transition-colors hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {t('lessons.catalog.clearFilters')}
                </button>
              }
            />
          )}
        </>
      )}
    </div>
  );
};

export default MinnaLessonsExplorer;
