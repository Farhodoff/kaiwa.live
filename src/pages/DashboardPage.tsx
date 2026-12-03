import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  ChevronRight,
  Headphones,
  RotateCcw,
  Target,
} from 'lucide-react';
import { useStudyData } from '../context/StudyPlannerContext';
import { useLanguage } from '../context/LanguageContext';
import { useSafeT } from '../hooks/useSafeT';
import { LearningPathEngine } from '../services/LearningPathEngine';
import { NextBestAction } from '../types/learningPath';
import { getStudyFlashcards } from '../utils/flashcardScope';
import { isDue } from '../utils/srs';
import { formatStudyDate } from '../utils/studyDate';
import { StudyGoal } from '../components/learning/StudyGoal';
import {
  ErrorState,
  LearningListItem,
  LoadingState,
  PageHeader,
  PrimaryAction,
  SectionHeader,
} from '../components/ui';

export default function DashboardPage() {
  const { loading, flashcards, subjects, targetLevel, targetGoal, user } = useStudyData();
  const { language } = useLanguage();
  const t = useSafeT();
  const lang = language === 'ja' ? 'ja' : language === 'en' ? 'en' : 'uz';

  const [nextAction, setNextAction] = useState<NextBestAction | null>(null);
  const [state, setState] = useState<'loading' | 'success' | 'error'>('loading');
  const [retry, setRetry] = useState(0);

  const level = ['N5', 'N4', 'N3', 'N2', 'N1'].includes(targetLevel) ? targetLevel : 'N5';
  const activeCards = getStudyFlashcards(flashcards, subjects);
  const now = new Date();
  const dueCount = activeCards.filter((card) => isDue(card, now)).length;

  useEffect(() => {
    if (loading) return;
    let cancelled = false;
    setState('loading');
    setNextAction(null);
    LearningPathEngine.getLearningPathState(user?.id || 'default-user', {
      forceLanguage: 'ja',
      skipDailyPlan: true,
      cachedFlashcards: flashcards,
      cachedSubjects: subjects,
    })
      .then((result) => {
        if (!cancelled) {
          setNextAction(result.nextAction);
          setState('success');
        }
      })
      .catch(() => {
        if (!cancelled) setState('error');
      });
    return () => {
      cancelled = true;
    };
  }, [loading, user?.id, targetLevel, targetGoal, flashcards, subjects, retry]);

  const lessonRoute = `/jlpt?tab=lessons&level=${level}`;
  const isCoreAction = Boolean(
    nextAction?.route &&
    /^\/(lesson\/|jlpt(?:\?|\/|$)|study-mode(?:\?|\/|$)|flashcards(?:\?|\/|$)|exams(?:\?|\/|$)|roadmap(?:\?|$))/.test(
      nextAction.route,
    ) &&
    !/[?&]tab=(writing|n1_mastery)/.test(nextAction.route) &&
    !/^\/jlpt(?:-writing|\/(?:writing|sakubun))/.test(nextAction.route) &&
    (!/^(?:\/study-mode(?:\?|\/|$)|\/flashcards(?:\/study\/|\?.*study=))/.test(nextAction.route) ||
      activeCards.length > 0),
  );
  const recommendedRoute = isCoreAction ? nextAction!.route : lessonRoute;
  const isRecommendedReview = /^(?:\/study-mode|\/flashcards)/.test(recommendedRoute);
  const actionRoute = dueCount > 0 ? '/flashcards?study=all' : recommendedRoute;
  const nextLessonRoute = isCoreAction && !isRecommendedReview ? recommendedRoute : lessonRoute;

  const actionTitle =
    dueCount > 0
      ? lang === 'en' && dueCount === 1
        ? t('dashboard.dueHeadlineOne')
        : t('dashboard.dueHeadline', { count: dueCount })
      : isCoreAction
        ? nextAction!.title
        : t('dashboard.defaultLessonTitle');

  const actionDescription =
    dueCount > 0
      ? t('dashboard.dueDescription')
      : isCoreAction
        ? nextAction?.description ||
          nextAction?.reason?.description ||
          t('dashboard.defaultLessonDescription')
        : t('dashboard.defaultLessonDescription');

  const ctaLabel = dueCount > 0 ? t('dashboard.startReview') : t('dashboard.startLesson');
  const today = formatStudyDate(new Date(), lang, true);

  const reviewDescription =
    dueCount > 0
      ? lang === 'en' && dueCount === 1
        ? t('dashboard.reviewDueOne')
        : t('dashboard.reviewDueCount', { count: dueCount })
      : activeCards.length > 0
        ? t('dashboard.reviewCaughtUp')
        : t('dashboard.reviewEmpty');

  const lessonDescription =
    dueCount > 0 && isCoreAction && !isRecommendedReview && nextAction?.title
      ? nextAction.title
      : t('dashboard.lessonDescription');

  const planItems = [
    {
      step: '01',
      icon: RotateCcw,
      route: dueCount > 0 ? '/flashcards?study=all' : '/flashcards',
      title: t('dashboard.review'),
      description: reviewDescription,
      meta:
        dueCount > 0
          ? t('dashboard.statusDue', { count: dueCount })
          : activeCards.length > 0
            ? t('dashboard.statusReady')
            : undefined,
      status: dueCount > 0 ? ('active' as const) : ('default' as const),
    },
    {
      step: '02',
      icon: BookOpen,
      route: nextLessonRoute,
      title: t('dashboard.lesson'),
      description: lessonDescription,
      meta: dueCount === 0 ? t('dashboard.statusNext') : undefined,
      status: dueCount === 0 ? ('active' as const) : ('default' as const),
    },
    {
      step: '03',
      icon: Headphones,
      route: `/jlpt?tab=listening&level=${level}`,
      title: t('dashboard.listening'),
      description: t('dashboard.listeningDescription'),
      meta: undefined,
      status: 'default' as const,
    },
  ];

  if (loading) {
    return (
      <div className="study-page">
        <LoadingState label={t('dashboard.loading')} />
      </div>
    );
  }

  return (
    <div className="study-page">
      <PageHeader
        eyebrow={today}
        title={t('dashboard.title')}
        subtitle={t('dashboard.subtitle')}
        badge={
          <span className="inline-flex min-h-11 items-center rounded-full border border-border bg-surface px-ds-4 text-sm font-semibold text-foreground">
            JLPT {level}
          </span>
        }
      />

      <section
        aria-labelledby="next-step-heading"
        className="rounded-lg border border-border bg-surface p-ds-6 shadow-xs sm:p-ds-8"
      >
        <p className="ds-caption font-semibold uppercase tracking-wide text-primary">
          {t('dashboard.startHere')}
        </p>
        <h2
          id="next-step-heading"
          className="ds-section-title mt-ds-2 max-w-2xl text-xl sm:text-2xl"
        >
          {actionTitle}
        </h2>
        <p className="ds-body mt-ds-2 max-w-2xl">{actionDescription}</p>

        <div className="mt-ds-6">
          <PrimaryAction
            to={actionRoute}
            trailingIcon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
          >
            {ctaLabel}
          </PrimaryAction>
        </div>

        {state === 'loading' && (
          <LoadingState
            variant="inline"
            label={t('dashboard.recommendationLoading')}
            className="mt-ds-4"
          />
        )}

        {state === 'error' && (
          <ErrorState
            compact
            title={t('dashboard.recommendationErrorTitle')}
            description={t('dashboard.recommendationError')}
            onRetry={() => setRetry((n) => n + 1)}
            className="mt-ds-4"
          />
        )}
      </section>

      <div className="grid items-start gap-ds-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section aria-labelledby="study-order-heading" className="min-w-0 space-y-ds-4">
          <SectionHeader
            id="study-order-heading"
            title={t('dashboard.todayPlan')}
            description={t('dashboard.todayPlanDescription')}
          />

          <ol className="divide-y divide-border-subtle border-y border-border-subtle">
            {planItems.map((item) => (
              <li key={`${item.step}-${item.route}`}>
                <LearningListItem
                  to={item.route}
                  title={item.title}
                  description={item.description}
                  meta={item.meta}
                  status={item.status}
                  leading={
                    <div className="flex items-center gap-ds-3">
                      <span className="ds-caption w-5 shrink-0 tabular-nums">{item.step}</span>
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                          item.status === 'active'
                            ? 'bg-primary/10 text-primary'
                            : 'bg-surface-elevated text-muted-foreground group-hover:text-primary'
                        }`}
                        aria-hidden="true"
                      >
                        <item.icon className="h-[18px] w-[18px]" aria-hidden="true" />
                      </span>
                    </div>
                  }
                />
              </li>
            ))}
          </ol>
        </section>

        <aside aria-label={t('dashboard.secondarySectionLabel')} className="min-w-0 space-y-ds-4">
          <details className="border-b border-border-subtle">
            <summary className="flex min-h-14 cursor-pointer list-none items-center gap-ds-3 rounded-md px-ds-2 py-ds-3 transition-colors hover:bg-surface-elevated/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
              <Target className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              <span className="min-w-0 flex-1 text-sm font-medium text-foreground">
                {t('dashboard.editGoal')}
                <span className="ds-caption mt-0.5 block">JLPT {level}</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </summary>
            <StudyGoal key={user?.id || 'guest'} />
          </details>

          <LearningListItem
            to="/progress"
            title={t('dashboard.results')}
            description={t('dashboard.resultsDescription')}
            leading={
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-elevated text-muted-foreground group-hover:text-primary">
                <BarChart3 className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
            }
          />
        </aside>
      </div>
    </div>
  );
}
