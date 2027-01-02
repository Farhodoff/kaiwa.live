import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { LearningOrchestrator } from '../services/LearningOrchestrator';
import { useStudyData } from '../context/StudyPlannerContext';
import { LessonService } from '../services/LessonService';
import { resolveCanonicalCurriculumId } from '../data/curriculum/curriculumLessons';
import { LearningSignalService } from '../services/LearningSignalService';
import { Lesson, LessonStep, UserLessonProgress } from '../types/lesson';
import { IncorrectAnswerSignal } from '../types/learningSignals';
import { LearnStepView } from '../components/lesson/LearnStepView';
import { PracticeStepView } from '../components/lesson/PracticeStepView';
import { TestStepView, MissedQuestionInfo } from '../components/lesson/TestStepView';
import { LessonCompletionView } from '../components/lesson/LessonCompletionView';
import { LessonPlayerHeader } from '../components/lesson/LessonPlayerHeader';
import { LessonSaveStatus } from '../components/lesson/LessonSaveStatus';
import { LessonExitConfirmDialog } from '../components/lesson/LessonExitConfirmDialog';
import { LoadingState } from '../components/ui/LoadingState';
import { ErrorState } from '../components/ui/ErrorState';
import { ActivityLoggingService } from '../services/ActivityLoggingService';
import { useGamificationStore } from '../stores/useGamificationStore';
import { useSEO } from '../hooks/useSEO';
import { useSafeT } from '../hooks/useSafeT';
import { toast } from '../hooks/use-toast';
import { ErrorNotificationService } from '../services/ErrorNotificationService';
import { toDeterministicUUID } from '../utils/uuid';
import {
  completedLessonSteps,
  unlockedLessonStep,
  recordLessonStep,
  validStepResult,
  verifiedLessonCompletion,
  lessonAggregateScore,
  lessonPassingScore,
  isMondaiListeningStep,
  lessonHasListeningStep,
} from '../utils/lessonProgression';

const LessonPlayerContent: React.FC = () => {
  const { lessonId } = useParams<{ lessonId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, awardXP, settings, updateSettings } = useStudyData();
  const t = useSafeT();

  const [lesson, setLesson] = useState<Lesson | null>(() => {
    if (!lessonId) return null;
    const initial = LessonService.getLessonById(lessonId);
    return initial && initial.steps && initial.steps.length > 0 ? initial : null;
  });
  const [currentStepIdx, setCurrentStepIdx] = useState(0);
  const [isLessonCompleted, setIsLessonCompleted] = useState(false);
  const [quizResult, setQuizResult] = useState<
    { score: number; total: number; percentage: number } | undefined
  >(undefined);
  const [loading, setLoading] = useState(() => {
    if (!lessonId) return false;
    const initial = LessonService.getLessonById(lessonId);
    if (!initial) return false;
    return !(initial.steps && initial.steps.length > 0);
  });
  const [loadError, setLoadError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const sessionErrorsRef = useRef<IncorrectAnswerSignal[]>([]);
  const [srsSummary, setSrsSummary] = useState<{ newCardsCount: number; mistakesCount: number }>({
    newCardsCount: 0,
    mistakesCount: 0,
  });
  const completionInFlightRef = useRef(false);
  const completionRewardEligibleRef = useRef<boolean | null>(null);
  const completionRewardGrantedRef = useRef(false);
  const completionSignalsProcessedRef = useRef(false);
  const completionActivityLoggedRef = useRef(false);
  const completionSummaryRef = useRef<{ newCardsCount: number; mistakesCount: number } | null>(
    null,
  );
  const [awardedXp, setAwardedXp] = useState(0);
  const [progress, setProgress] = useState<UserLessonProgress | null>(null);
  const progressRef = useRef<UserLessonProgress | null>(null);
  const [savingProgress, setSavingProgress] = useState(false);
  const savingProgressRef = useRef(false);
  const [saveError, setSaveError] = useState('');
  const [lockedStepNotice, setLockedStepNotice] = useState(false);
  const [hasUnsavedAnswers, setHasUnsavedAnswers] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const pendingProgressRef = useRef<UserLessonProgress | null>(null);
  const retryActionRef = useRef<(() => Promise<void>) | null>(null);
  const stepHeadingRef = useRef<HTMLDivElement | null>(null);
  const exitButtonRef = useRef<HTMLButtonElement | null>(null);
  const tRef = useRef(t);
  tRef.current = t;

  useEffect(() => {
    setHasUnsavedAnswers(false);
  }, [currentStepIdx, isLessonCompleted]);

  useEffect(() => {
    completionRewardEligibleRef.current = null;
    completionRewardGrantedRef.current = false;
    completionSignalsProcessedRef.current = false;
    completionActivityLoggedRef.current = false;
    completionSummaryRef.current = null;
    setAwardedXp(0);
  }, [lessonId]);

  const persistProgress = async (next: UserLessonProgress) => {
    if (savingProgressRef.current) return false;
    savingProgressRef.current = true;
    setSavingProgress(true);
    setSaveError('');
    next = { ...next, mistakes: [...sessionErrorsRef.current] };
    pendingProgressRef.current = next;
    retryActionRef.current = async () => {
      if (!pendingProgressRef.current || !lesson) return;
      const targetProgress = pendingProgressRef.current;
      if (!(await persistProgress(targetProgress))) return;
      if (verifiedLessonCompletion(lesson, targetProgress)) {
        await handleCompleteLesson(lessonAggregateScore(lesson, targetProgress));
      } else {
        setCurrentStepIdx(targetProgress.currentStepIndex);
      }
    };
    try {
      await LessonService.saveLessonProgress(user?.id || '', next);
      progressRef.current = next;
      setProgress(next);
      pendingProgressRef.current = null;
      retryActionRef.current = null;
      return true;
    } catch {
      setSaveError(t('lessons.player.saveErrorMessage'));
      return false;
    } finally {
      savingProgressRef.current = false;
      setSavingProgress(false);
    }
  };

  useSEO({
    title: lesson
      ? t('lessons.player.seoTitle', { title: lesson.title })
      : t('lessons.player.seoFallbackTitle'),
    description: lesson ? lesson.description : t('lessons.player.seoFallbackDescription'),
    canonical: `/lesson/${lessonId || ''}`,
  });

  useEffect(() => {
    setLoadError(false);
    if (!lessonId) {
      setLesson(null);
      setLoading(false);
      return;
    }

    let isMounted = true;

    const setupLesson = (foundLesson: Lesson) => {
      // The course catalogue lets learners choose any Japanese lesson explicitly.
      const access =
        foundLesson.language === 'ja'
          ? { allowed: true, reason: '', redirectTo: undefined }
          : LearningOrchestrator.canAccessLesson(lessonId, user?.id || '', foundLesson.language);
      if (!access.allowed) {
        console.warn(`[LessonPlayer] Access denied: ${access.reason}`);
        toast({
          title: tRef.current('lessons.player.lockedLessonTitle'),
          description: access.reason || tRef.current('lessons.player.lockedLessonDescription'),
        });
        navigate(access.redirectTo || '/jlpt', { replace: true });
        return;
      }
      setLesson(foundLesson);
      setLoadError(false);

      const stepParam = searchParams.get('step');
      let targetStepIdx: number | null = null;

      if (stepParam) {
        if (stepParam === 'mondai' || stepParam === 'listening' || stepParam === 'choukai') {
          const mondaiIdx = foundLesson.steps.findIndex((s) => isMondaiListeningStep(s));
          if (mondaiIdx >= 0) {
            targetStepIdx = mondaiIdx;
          }
        } else {
          const parsed = parseInt(stepParam, 10);
          if (!isNaN(parsed) && parsed >= 0 && parsed < foundLesson.steps.length) {
            targetStepIdx = parsed;
          }
        }
      }

      const savedProgress = LessonService.getLessonProgress(user?.id || '', foundLesson.id);
      const initialProgress: UserLessonProgress = savedProgress || {
        lessonId: foundLesson.id,
        userId: user?.id || 'guest',
        currentStepIndex: 0,
        completedStepIds: [],
        isCompleted: false,
        lastAttemptedAt: new Date().toISOString(),
        progressionVersion: 1,
        stepResults: {},
      };
      sessionErrorsRef.current = initialProgress.mistakes || [];
      progressRef.current = initialProgress;
      setProgress(initialProgress);
      const unlocked = unlockedLessonStep(foundLesson, initialProgress);
      const savedIndex = initialProgress.currentStepIndex ?? 0;
      const savedStepIsDone = completedLessonSteps(foundLesson, initialProgress).includes(
        foundLesson.steps[savedIndex]?.id,
      );
      const requested = targetStepIdx ?? (savedStepIsDone ? unlocked : savedIndex);
      setCurrentStepIdx(Math.max(0, Math.min(requested, unlocked)));
      const blockedDirectStep = targetStepIdx !== null && targetStepIdx > unlocked;
      setLockedStepNotice(blockedDirectStep);
      if (blockedDirectStep) {
        toast({
          title: tRef.current('lessons.player.lockedStepTitle'),
          description: tRef.current('lessons.player.lockedStepDescription'),
        });
      }
      const historicalCompletion = savedProgress?.isCompleted && !savedProgress.progressionVersion;
      if (
        targetStepIdx === null &&
        (verifiedLessonCompletion(foundLesson, savedProgress) || historicalCompletion)
      ) {
        setIsLessonCompleted(true);
        setQuizResult(savedProgress?.quizScore);
      }
      setLoading(false);
    };

    const syncLesson = LessonService.getLessonById(lessonId);
    if (!resolveCanonicalCurriculumId(lessonId) && syncLesson?.steps.length) {
      setupLesson(syncLesson);
    } else {
      setLoading(true);
      LessonService.loadLessonById(lessonId)
        .then((foundLesson) => {
          if (!isMounted) return;
          if (foundLesson) {
            setupLesson(foundLesson);
          } else {
            setLoading(false);
          }
        })
        .catch(() => {
          if (!isMounted) return;
          setLesson(null);
          setLoadError(true);
          setLoading(false);
        });
    }

    return () => {
      isMounted = false;
    };
  }, [lessonId, user?.id, searchParams, navigate, loadAttempt]);

  const totalSteps = lesson ? lesson.steps.length : 0;
  const completedIds = lesson ? completedLessonSteps(lesson, progress) : [];
  const unlockedStepIdx = lesson ? unlockedLessonStep(lesson, progress) : 0;
  const progressPercentage =
    totalSteps > 0
      ? Math.round(((isLessonCompleted ? totalSteps : completedIds.length) / totalSteps) * 100)
      : 0;
  const currentStep: LessonStep | undefined = lesson?.steps[currentStepIdx];
  const canContinue =
    !!currentStep &&
    (currentStep.type === 'learn' ||
      validStepResult(currentStep, progress?.stepResults?.[currentStep.id]));

  const handlePracticeIncorrectAnswer = (
    exerciseId: string,
    prompt: string,
    userAnswer: string | number,
    expectedAnswer: string | number,
    explanation?: string,
  ) => {
    if (!lesson || !currentStep) return;
    const errSig: IncorrectAnswerSignal = {
      id: 'err_' + Math.random().toString(36).substring(2, 9),
      type: 'incorrect_answer',
      language: lesson.language,
      lessonId: lesson.id,
      userId: user?.id || 'guest',
      stepId: currentStep.id,
      questionId: exerciseId,
      prompt,
      userAnswer,
      expectedAnswer,
      explanation,
      attemptCount: 1,
      timestamp: new Date().toISOString(),
    };
    sessionErrorsRef.current = [...sessionErrorsRef.current, errSig];
  };

  const handleNextStep = async () => {
    if (
      !lesson ||
      !currentStep ||
      !progressRef.current ||
      savingProgressRef.current ||
      completionInFlightRef.current
    )
      return;
    if (
      currentStep.type !== 'learn' &&
      !validStepResult(currentStep, progressRef.current.stepResults?.[currentStep.id])
    )
      return;
    let next = progressRef.current;
    if (currentStep.type === 'learn') next = recordLessonStep(lesson, next, currentStepIdx);
    next = { ...next, currentStepIndex: Math.min(currentStepIdx + 1, totalSteps - 1) };
    if (!(await persistProgress(next))) return;
    if (verifiedLessonCompletion(lesson, next))
      await handleCompleteLesson(lessonAggregateScore(lesson, next));
    else {
      setLockedStepNotice(false);
      setCurrentStepIdx(next.currentStepIndex);
    }
  };

  const handlePrevStep = () => {
    if (currentStepIdx > 0 && !savingProgressRef.current) setCurrentStepIdx((prev) => prev - 1);
  };

  const handleJumpToStep = async (idx: number) => {
    if (
      !lesson ||
      !progressRef.current ||
      savingProgressRef.current ||
      idx < 0 ||
      idx > unlockedStepIdx ||
      idx === currentStepIdx
    )
      return;
    const next = { ...progressRef.current, currentStepIndex: idx };
    if (await persistProgress(next)) {
      setIsLessonCompleted(false);
      setCurrentStepIdx(idx);
    }
  };

  const handlePracticeCompletion = async (result: { score: number; total: number }) => {
    if (!lesson || !progressRef.current || currentStep?.type !== 'practice') return;
    await persistProgress(
      recordLessonStep(lesson, progressRef.current, currentStepIdx, result.score, result.total),
    );
  };

  const handleTestCompletion = async (result: {
    score: number;
    total: number;
    percentage: number;
    missedQuestions: MissedQuestionInfo[];
  }) => {
    if (!lesson || !currentStep) return;

    const testErrors: IncorrectAnswerSignal[] = (result.missedQuestions || []).map((mq) => ({
      id: 'err_' + Math.random().toString(36).substring(2, 9),
      type: 'incorrect_answer',
      language: lesson.language,
      lessonId: lesson.id,
      userId: user?.id || 'guest',
      stepId: currentStep.id,
      questionId: mq.questionId,
      prompt: mq.prompt,
      userAnswer: mq.userAnswer,
      expectedAnswer: mq.expectedAnswer,
      explanation: mq.explanation,
      attemptCount: 1,
      timestamp: new Date().toISOString(),
    }));

    const allErrors = [...sessionErrorsRef.current, ...testErrors];
    sessionErrorsRef.current = allErrors;

    if (!progressRef.current || currentStep.type !== 'test' || savingProgressRef.current) return;
    const next = recordLessonStep(
      lesson,
      progressRef.current,
      currentStepIdx,
      result.score,
      result.total,
    );
    const passed = validStepResult(currentStep, next.stepResults?.[currentStep.id]);
    next.currentStepIndex = passed ? Math.min(currentStepIdx + 1, totalSteps - 1) : currentStepIdx;
    if (!(await persistProgress(next)) || !passed) return;
    if (verifiedLessonCompletion(lesson, next))
      await handleCompleteLesson(lessonAggregateScore(lesson, next), allErrors);
    else setCurrentStepIdx(next.currentStepIndex);
  };

  const handleCompleteLesson = async (
    score: { score: number; total: number; percentage: number },
    mistakes: IncorrectAnswerSignal[] = sessionErrorsRef.current,
  ) => {
    if (
      !lesson ||
      completionInFlightRef.current ||
      !verifiedLessonCompletion(lesson, progressRef.current)
    )
      return;
    completionInFlightRef.current = true;
    setSaveError('');

    const activeUserId = user?.id || 'guest';
    const existingProgress = LessonService.getLessonProgress(activeUserId, lesson.id);
    const alreadyCompleted = !!(existingProgress?.isCompleted || existingProgress?.completedAt);
    if (completionRewardEligibleRef.current === null) {
      completionRewardEligibleRef.current = !alreadyCompleted;
    }
    const rewardEligible = completionRewardEligibleRef.current;

    setSavingProgress(true);
    try {
      await LessonService.completeLesson(activeUserId, lesson.id, score);
      if (rewardEligible && !completionRewardGrantedRef.current && awardXP) {
        await awardXP(50);
        completionRewardGrantedRef.current = true;
        setAwardedXp(50);
      }

      if (!completionSignalsProcessedRef.current) {
        const summary = await LearningSignalService.processLessonCompletion(
          activeUserId,
          lesson,
          score,
          mistakes,
        );
        completionSummaryRef.current = summary;
        completionSignalsProcessedRef.current = true;
        setSrsSummary(summary);
      } else if (completionSummaryRef.current) {
        setSrsSummary(completionSummaryRef.current);
      }

      if (!completionActivityLoggedRef.current) {
        await ActivityLoggingService.logActivity(
          {
            id: toDeterministicUUID(`${activeUserId}:lesson:${lesson.id}:completion`),
            activityType: 'lesson',
            activityTitle: t('lessons.player.activityTitle', { title: lesson.title }),
            durationMinutes: lesson.estimatedDurationMinutes || 20,
            itemsCount: lesson.steps.length,
            xpEarned: rewardEligible ? 50 : 0,
            skipXpAward: true,
            metadata: {
              lessonId: lesson.id,
              level: lesson.level,
              unitId: lesson.unitId,
              score: score.percentage,
            },
          },
          activeUserId,
        );
        completionActivityLoggedRef.current = true;
      }

      if (lessonHasListeningStep(lesson) && rewardEligible) {
        useGamificationStore.getState().recordQuestProgress('listening', 1);
      }
      setQuizResult(score);
      setIsLessonCompleted(true);
      retryActionRef.current = null;
    } catch (err) {
      console.error('[LessonPlayerPage] Failed to complete lesson mastery pipeline:', err);
      setSaveError(t('lessons.player.saveErrorMessage'));
      retryActionRef.current = () => handleCompleteLesson(score, mistakes);
      ErrorNotificationService.notifyError({
        title: t('lessons.player.completionSaveErrorTitle'),
        message: t('lessons.player.completionSaveErrorDescription'),
        error: err,
        retryLabel: t('lessons.player.retrySave'),
        retryAction: () => handleCompleteLesson(score, mistakes),
      });
    } finally {
      completionInFlightRef.current = false;
      setSavingProgress(false);
    }
  };

  const navigateToCatalog = () => {
    const level = lesson?.language === 'ja' ? `?level=${lesson.level.toLowerCase()}` : '';
    navigate(`/jlpt${level}`);
  };

  const handleExit = () => {
    if (
      !isLessonCompleted &&
      hasUnsavedAnswers &&
      (currentStep?.type === 'test' || currentStep?.type === 'practice')
    ) {
      setShowExitConfirm(true);
      return;
    }
    navigateToCatalog();
  };

  const handleCancelExit = () => {
    setShowExitConfirm(false);
    setTimeout(() => {
      exitButtonRef.current?.focus();
    }, 0);
  };

  if (loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center px-4">
        <LoadingState label={t('lessons.player.loadingLesson')} />
      </div>
    );
  }

  if (!lesson) {
    return (
      <div className="mx-auto my-12 max-w-md px-4">
        <ErrorState
          title={t('lessons.player.notFoundTitle')}
          description={
            loadError
              ? t('lessons.player.loadErrorDescription')
              : t('lessons.player.notFoundDescription')
          }
          onRetry={loadError ? () => setLoadAttempt((attempt) => attempt + 1) : undefined}
          retryLabel={t('common.retry')}
          action={
            <button
              type="button"
              onClick={handleExit}
              className="min-h-11 rounded-md bg-primary px-5 text-xs font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {t('lessons.player.backToLessons')}
            </button>
          }
        />
      </div>
    );
  }

  const currentStepToneClass =
    currentStep?.type === 'learn'
      ? 'border-info text-info'
      : currentStep?.type === 'practice'
        ? 'border-primary text-primary'
        : currentStep && isMondaiListeningStep(currentStep)
          ? 'border-warning text-warning'
          : 'border-success text-success';

  return (
    <div className="lesson-player flex h-full w-full flex-col justify-between overflow-hidden bg-background">
      <LessonPlayerHeader
        lesson={lesson}
        currentStepIdx={currentStepIdx}
        totalSteps={totalSteps}
        unlockedStepIdx={unlockedStepIdx}
        completedIds={completedIds}
        progressPercentage={progressPercentage}
        isLessonCompleted={isLessonCompleted}
        savingProgress={savingProgress}
        showFurigana={Boolean(settings?.showFurigana)}
        onToggleFurigana={() => updateSettings({ showFurigana: !settings.showFurigana })}
        onJumpToStep={handleJumpToStep}
        onExit={handleExit}
        exitButtonRef={exitButtonRef}
      />

      {/* Main Content Area — preserves xl:max-w-5xl 2xl:max-w-6xl 3xl:max-w-7xl for UltrawideLayoutIntegrity */}
      <div className="mx-auto w-full max-w-4xl flex-1 overflow-y-auto overscroll-contain px-4 py-5 pb-24 sm:px-6 sm:py-7 sm:pb-28 md:px-8 xl:max-w-5xl 2xl:max-w-6xl 3xl:max-w-7xl">
        {lockedStepNotice && !isLessonCompleted && (
          <div
            role="status"
            aria-live="polite"
            className="mb-4 rounded-lg border border-warning/30 bg-warning/10 px-4 py-2.5 text-xs font-medium text-warning"
          >
            <strong className="font-semibold">{t('lessons.player.lockedStepTitle')}:</strong>{' '}
            <span>{t('lessons.player.lockedStepDescription')}</span>
          </div>
        )}
        {isLessonCompleted ? (
          <LessonCompletionView
            lesson={lesson}
            userId={user?.id}
            scoreData={quizResult}
            progress={progress}
            newCardsCount={srsSummary.newCardsCount}
            mistakesCount={srsSummary.mistakesCount}
            awardedXp={awardedXp}
            onExit={navigateToCatalog}
            onReviewLesson={() => {
              setIsLessonCompleted(false);
              setHasUnsavedAnswers(false);
              setCurrentStepIdx(0);
            }}
          />
        ) : currentStep ? (
          <div className="space-y-4 sm:space-y-6">
            {/* Step Type Pill Header */}
            <div
              ref={stepHeadingRef}
              className="mb-2 flex items-center border-b border-border-subtle pb-3"
            >
              <span
                className={`flex items-center gap-1.5 border-l-2 pl-3 text-sm font-semibold ${currentStepToneClass}`}
              >
                {isMondaiListeningStep(currentStep) && <span aria-hidden="true">🎧 </span>}
                {currentStep.title}
              </span>
            </div>

            {currentStep.type === 'learn' && currentStep.learnData && (
              <LearnStepView
                key={currentStep.id}
                content={currentStep.learnData}
                language={lesson.language}
                lesson={lesson}
                userId={user?.id || 'guest'}
              />
            )}

            {currentStep.type === 'practice' && currentStep.practiceData && (
              <PracticeStepView
                key={currentStep.id}
                onCompletePractice={handlePracticeCompletion}
                instructions={currentStep.practiceData.instructions}
                exercises={currentStep.practiceData.exercises}
                onIncorrectAnswer={handlePracticeIncorrectAnswer}
                onNextStep={handleNextStep}
                onDirtyChange={setHasUnsavedAnswers}
              />
            )}

            {currentStep.type === 'test' && currentStep.testData && (
              <TestStepView
                key={`${currentStep.id}:${user?.id || 'guest'}`}
                n5StepId={
                  lesson?.level === 'N5' &&
                  /^ja-minna-l(?:[1-9]|1\d|2[0-5])-s[34]$/.test(currentStep.id)
                    ? currentStep.id
                    : undefined
                }
                attemptUserId={user?.id}
                instructions={currentStep.testData.instructions}
                questions={currentStep.testData.questions}
                passingScorePercentage={currentStep.testData.passingScorePercentage}
                onCompleteTest={handleTestCompletion}
                onDirtyChange={setHasUnsavedAnswers}
              />
            )}
          </div>
        ) : null}
      </div>

      <LessonSaveStatus
        message={saveError}
        disabled={savingProgress}
        onRetry={() => {
          if (retryActionRef.current) {
            void retryActionRef.current();
          } else if (pendingProgressRef.current) {
            void persistProgress(pendingProgressRef.current);
          }
        }}
      />

      {!isLessonCompleted && currentStep && currentStep.type !== 'learn' && !canContinue && (
        <p className="px-4 py-2 text-center text-xs text-muted-foreground">
          {currentStep.type === 'practice'
            ? t('lessons.player.practiceRequirementHint', {
                score: lessonPassingScore(currentStep),
              })
            : t('lessons.player.testRequirementHint', {
                score: lessonPassingScore(currentStep),
              })}
        </p>
      )}

      {/* Bottom Step Controller Footer */}
      {!isLessonCompleted && (
        <div className="z-20 shrink-0 border-t border-border-subtle bg-surface/95 p-3 pb-[max(env(safe-area-inset-bottom),0.875rem)] backdrop-blur-xl sm:p-4">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-2.5 sm:gap-4 xl:max-w-5xl 2xl:max-w-6xl 3xl:max-w-7xl">
            <button
              type="button"
              onClick={handlePrevStep}
              disabled={currentStepIdx === 0 || savingProgress}
              className="min-h-11 shrink-0 cursor-pointer touch-manipulation select-none rounded-md px-3 text-xs font-semibold text-muted-foreground transition-colors hover:bg-surface-elevated hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-35 sm:px-4"
            >
              <span className="sm:hidden">{t('lessons.player.prevStepShort')}</span>
              <span className="hidden sm:inline">{t('lessons.player.prevStep')}</span>
            </button>

            {lesson && totalSteps > 1 && (
              <select
                value={currentStepIdx}
                disabled={savingProgress}
                onChange={(e) => handleJumpToStep(Number(e.target.value))}
                aria-label={t('lessons.player.jumpToStep')}
                className="min-h-11 min-w-0 flex-1 cursor-pointer truncate rounded-md border border-border-subtle bg-surface px-2 text-center text-xs font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex-none sm:px-3"
              >
                {lesson.steps.map((s, i) => (
                  <option key={s.id} value={i} disabled={i > unlockedStepIdx}>
                    {i + 1}/{totalSteps} · {s.title}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={handleNextStep}
              disabled={!canContinue || savingProgress}
              aria-label={
                currentStepIdx === totalSteps - 1
                  ? t('lessons.player.finishLesson')
                  : t('lessons.player.nextStep')
              }
              className="flex min-h-11 shrink-0 cursor-pointer touch-manipulation select-none items-center gap-1.5 rounded-md bg-primary px-4 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40 sm:gap-2 sm:px-6 md:text-sm"
            >
              <span>
                {savingProgress ? (
                  t('lessons.player.saving')
                ) : currentStepIdx === totalSteps - 1 ? (
                  <>
                    <span className="sm:hidden">{t('lessons.player.finishLessonShort')}</span>
                    <span className="hidden sm:inline">{t('lessons.player.finishLesson')}</span>
                  </>
                ) : (
                  <>
                    <span className="sm:hidden">{t('lessons.player.nextStepShort')}</span>
                    <span className="hidden sm:inline">{t('lessons.player.nextStep')}</span>
                  </>
                )}
              </span>
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <LessonExitConfirmDialog
        open={showExitConfirm}
        onCancel={handleCancelExit}
        onConfirm={() => {
          setShowExitConfirm(false);
          navigateToCatalog();
        }}
      />
    </div>
  );
};

export const LessonPlayerPage: React.FC = () => {
  const { lessonId } = useParams<{ lessonId: string }>();
  const { user } = useStudyData();
  return <LessonPlayerContent key={`${user?.id || 'guest'}:${lessonId}`} />;
};

export default LessonPlayerPage;
