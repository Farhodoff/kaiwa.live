import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  CheckCircle2,
  XCircle,
  ArrowRight,
  RotateCcw,
  Sparkles,
  ChevronRight,
  Headphones,
  Mic,
} from 'lucide-react';
import { PracticeExercise } from '../../types/lesson';
import { practiceAnswerCorrect } from '../../utils/practiceAnswer';
import { FuriganaText, FuriganaMode } from '../jlpt/FuriganaText';
import { LessonAudioPlayer } from './LessonAudioPlayer';
import { FuriganaModeControl } from './FuriganaModeControl';
import { SentenceOrderingQuestion } from '../jlpt/SentenceOrderingQuestion';
import { useTTS } from '../../hooks/useTTS';
import { useSafeT } from '../../hooks/useSafeT';
import { EmptyState } from '../ui/EmptyState';
import { ErrorState } from '../ui/ErrorState';
import { ShadowingTrainerModal, ShadowingTarget } from '../speaking/ShadowingTrainerModal';

interface PracticeStepViewProps {
  instructions: string;
  exercises: PracticeExercise[];
  onCompleteExercise?: (exerciseId: string, isCorrect: boolean) => void;
  onIncorrectAnswer?: (
    exerciseId: string,
    prompt: string,
    userAnswer: string | number,
    expectedAnswer: string | number,
    explanation?: string,
  ) => void;
  onNextStep?: () => void;
  onCompletePractice?: (result: { score: number; total: number }) => void;
  onDirtyChange?: (dirty: boolean) => void;
}

export const PracticeStepView: React.FC<PracticeStepViewProps> = ({
  instructions,
  exercises,
  onCompleteExercise,
  onIncorrectAnswer,
  onNextStep,
  onCompletePractice,
  onDirtyChange,
}) => {
  const t = useSafeT();
  const [currentIdx, setCurrentIdx] = useState(0);
  const [userAnswers, setUserAnswers] = useState<Record<number, number | string>>({});
  const [isCompleted, setIsCompleted] = useState(false);
  const [attemptSeed, setAttemptSeed] = useState(0);
  const [furiganaMode, setFuriganaMode] = useState<FuriganaMode>('hover');
  const [audioError, setAudioError] = useState('');
  const [speaking, setSpeaking] = useState(false);
  const [selectionAnnouncement, setSelectionAnnouncement] = useState('');
  const [shadowingTarget, setShadowingTarget] = useState<ShadowingTarget | null>(null);
  const autoAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const summaryHeadingRef = useRef<HTMLHeadingElement | null>(null);

  const { speakText, stopSpeaking, unlockAudio, isPreparingAudio } = useTTS({
    language: 'ja',
    onSpeakStart: () => setSpeaking(true),
    onSpeakEnd: () => setSpeaking(false),
    onSpeakError: () => setAudioError(t('lessons.practice.audioError')),
  });

  useEffect(() => {
    return () => {
      if (autoAdvanceTimerRef.current) {
        clearTimeout(autoAdvanceTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    stopSpeaking();
    setAudioError('');
    setSpeaking(false);
    setSelectionAnnouncement('');
  }, [currentIdx, isCompleted, stopSpeaking]);

  useEffect(() => {
    if (isCompleted) {
      summaryHeadingRef.current?.focus();
    }
  }, [isCompleted]);

  const activeExercises = useMemo(() => {
    return exercises.map((ex) => {
      if (ex.type === 'sentence-order' || !ex.options || ex.options.length < 2) {
        return ex;
      }
      const correctText =
        typeof ex.correctAnswer === 'number' ? ex.options[ex.correctAnswer] : ex.correctAnswer;

      const shuffled = [...ex.options];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      const newCorrectIdx = shuffled.indexOf(correctText);

      return {
        ...ex,
        options: shuffled,
        correctAnswer: newCorrectIdx >= 0 ? newCorrectIdx : ex.correctAnswer,
      };
    });
  }, [exercises, attemptSeed]);

  const currentExercise = activeExercises[currentIdx];
  const totalExercises = activeExercises.length;
  const answeredCount = Object.keys(userAnswers).length;

  useEffect(() => {
    onDirtyChange?.(!isCompleted && answeredCount > 0);
  }, [isCompleted, answeredCount, onDirtyChange]);

  const isTwoColumns = useMemo(() => {
    if (!currentExercise?.options || currentExercise.options.length < 2) return false;
    return currentExercise.options.every((opt) => opt.length <= 24 && !opt.includes('\n'));
  }, [currentExercise]);

  const handleSelectOption = (optIdx: number) => {
    if (isCompleted) return;

    setUserAnswers((prev) => ({
      ...prev,
      [currentIdx]: optIdx,
    }));
    setSelectionAnnouncement(
      t('lessons.practice.selectedFeedback', { option: String.fromCharCode(65 + optIdx) }),
    );

    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current);
    }

    autoAdvanceTimerRef.current = setTimeout(() => {
      if (currentIdx < totalExercises - 1) {
        setCurrentIdx((prev) => prev + 1);
      } else {
        finishExercises({
          ...userAnswers,
          [currentIdx]: optIdx,
        });
      }
    }, 320);
  };

  const finishExercises = (answers: Record<number, number | string> = userAnswers) => {
    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current);
    }

    if (isCompleted || Object.keys(answers).length !== totalExercises || totalExercises === 0) {
      return;
    }
    let correctCount = 0;

    activeExercises.forEach((ex, idx) => {
      const selected = answers[idx];
      const correct = practiceAnswerCorrect(ex, selected);

      if (correct) correctCount++;
      onCompleteExercise?.(ex.id, correct);

      if (!correct && selected !== undefined) {
        const userDisplay =
          typeof selected === 'number' && ex.options
            ? ex.options[selected] || 'Nomaʼlum'
            : String(selected);

        const expectedDisplay =
          typeof ex.correctAnswer === 'number' && ex.options
            ? ex.options[ex.correctAnswer]
            : String(ex.correctAnswer);

        onIncorrectAnswer?.(ex.id, ex.prompt, userDisplay, expectedDisplay, ex.explanation);
      }
    });

    setIsCompleted(true);
    onCompletePractice?.({ score: correctCount, total: totalExercises });
  };

  const handleNextExercise = () => {
    if (userAnswers[currentIdx] === undefined) return;
    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current);
    }
    if (currentIdx < totalExercises - 1) {
      setCurrentIdx((prev) => prev + 1);
    } else {
      finishExercises();
    }
  };

  const handlePrevExercise = () => {
    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current);
    }
    if (currentIdx > 0) {
      setCurrentIdx((prev) => prev - 1);
    }
  };

  const handleRetry = () => {
    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current);
    }
    setUserAnswers({});
    setCurrentIdx(0);
    setIsCompleted(false);
    setAttemptSeed((prev) => prev + 1);
  };

  const scoreStats = useMemo(() => {
    let correctCount = 0;
    activeExercises.forEach((ex, idx) => {
      const selected = userAnswers[idx];
      if (practiceAnswerCorrect(ex, selected)) correctCount++;
    });

    const percentage = totalExercises > 0 ? Math.round((correctCount / totalExercises) * 100) : 0;
    return {
      correctCount,
      totalCount: totalExercises,
      percentage,
      isPassed: totalExercises > 0 && (correctCount / totalExercises) * 100 >= 70,
    };
  }, [activeExercises, userAnswers, totalExercises]);

  if (!currentExercise && !isCompleted) {
    return <EmptyState compact title={t('lessons.practice.empty')} />;
  }

  if (!isCompleted) {
    if (
      currentExercise.type === 'sentence-order' &&
      currentExercise.fragments &&
      currentExercise.correctOrder
    ) {
      const starPos = currentExercise.starPosition || 3;
      const parts = currentExercise.prompt.split('___');
      const questionData = {
        id: currentExercise.id,
        level: 'N3' as const,
        prefix: parts[0] || '',
        suffix: parts[1] || '',
        fragments: currentExercise.fragments,
        correctOrder: currentExercise.correctOrder,
        starPosition: starPos,
        correctSentence: currentExercise.hint || '',
        translationUz: currentExercise.explanation || '',
        explanationUzbek: currentExercise.explanation || '',
      };

      return (
        <div className="mx-auto max-w-2xl space-y-6 duration-200 animate-in fade-in xl:max-w-3xl 2xl:max-w-4xl 3xl:max-w-5xl">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                <Sparkles size={14} aria-hidden="true" />
                <span>{t('lessons.practice.sentenceOrderTitle')}</span>
              </span>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {instructions || t('lessons.practice.defaultInstructions')}
              </p>
            </div>
            <div className="shrink-0 rounded-full bg-surface-elevated px-3 py-1 text-xs font-bold tabular-nums text-foreground">
              {currentIdx + 1} / {totalExercises}
            </div>
          </div>

          <div className="border-y border-border-subtle py-5 sm:py-6">
            <SentenceOrderingQuestion
              key={currentExercise.id}
              question={questionData}
              onNext={handleNextExercise}
              onComplete={(correct) => {
                setUserAnswers((prev) => ({
                  ...prev,
                  [currentIdx]: correct ? 'correct' : 'incorrect',
                }));
              }}
            />

            <div className="mt-4 flex items-center justify-between gap-2.5 border-t border-border-subtle pt-4">
              <button
                type="button"
                onClick={handlePrevExercise}
                disabled={currentIdx === 0}
                className="min-h-11 cursor-pointer rounded-md border border-border-subtle px-4 text-xs font-semibold text-muted-foreground transition-colors hover:bg-surface-elevated hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40"
              >
                {t('lessons.practice.prev')}
              </button>
              <button
                type="button"
                onClick={handleNextExercise}
                disabled={userAnswers[currentIdx] === undefined}
                className="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-md bg-primary px-5 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span>
                  {currentIdx < totalExercises - 1
                    ? t('lessons.practice.continueBtn')
                    : t('lessons.practice.viewResults')}
                </span>
                <ChevronRight size={14} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="mx-auto max-w-2xl space-y-6 duration-200 animate-in fade-in xl:max-w-3xl 2xl:max-w-4xl 3xl:max-w-5xl">
        {/* Header / Subtitle */}
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-primary">
              <Sparkles size={14} aria-hidden="true" />
              <span>{t('lessons.practice.headerLabel')}</span>
            </span>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {instructions || t('lessons.practice.defaultInstructions')}
            </p>
          </div>
          <div className="shrink-0 rounded-full bg-surface-elevated px-3 py-1 text-xs font-bold tabular-nums text-foreground">
            {currentIdx + 1} / {totalExercises}
          </div>
        </div>

        {/* Exercise Card */}
        <div className="space-y-5 border-y border-border-subtle py-5 sm:space-y-6 sm:py-6">
          {(currentExercise.audioUrl || currentExercise.audioScript) && (
            <div className="space-y-2">
              <div className="flex items-center justify-between rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-warning">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <Headphones size={15} aria-hidden="true" />
                  <span>{t('lessons.practice.listeningBannerTitle')}</span>
                </div>
                <span className="hidden text-[11px] font-medium text-muted-foreground sm:inline">
                  {t('lessons.practice.listeningBannerHint')}
                </span>
              </div>
              {currentExercise.audioScript ? (
                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={isPreparingAudio}
                    onClick={() => {
                      setAudioError('');
                      if (speaking) {
                        stopSpeaking();
                        setSpeaking(false);
                        return;
                      }
                      unlockAudio();
                      void speakText(currentExercise.audioScript!);
                    }}
                    className="min-h-11 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60"
                  >
                    {isPreparingAudio
                      ? t('lessons.practice.preparingAudio')
                      : speaking
                        ? t('lessons.practice.stopSpeech')
                        : t('lessons.practice.listenSpeech')}
                  </button>
                  <p className="text-xs text-muted-foreground">{t('lessons.practice.ttsHint')}</p>
                  {audioError && (
                    <p role="alert" className="text-sm text-danger">
                      {audioError}
                    </p>
                  )}
                </div>
              ) : (
                currentExercise.audioUrl && (
                  <LessonAudioPlayer
                    key={`audio-ex-${currentExercise.id}-${currentIdx}`}
                    audioUrl={currentExercise.audioUrl}
                    audioTitle={
                      currentExercise.audioTitle || t('lessons.practice.listeningBannerTitle')
                    }
                  />
                )
              )}
            </div>
          )}

          {/* Prompt Header with Furigana Peek Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-2">
            <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              {currentExercise.audioUrl || currentExercise.audioScript
                ? t('lessons.practice.questionAudioLabel')
                : t('lessons.practice.questionTextLabel')}
            </span>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setShadowingTarget({
                    id: currentExercise.id,
                    japanese: currentExercise.prompt,
                    uzbek: currentExercise.explanation,
                    audioUrl: currentExercise.audioUrl,
                  })
                }
                className="flex min-h-11 items-center gap-1 rounded-md border border-border-subtle bg-surface-elevated px-2.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                title="Shadowing: Gapni eshitib qaytarish va talaffuzni tekshirish"
              >
                <Mic size={13} aria-hidden="true" />
                <span>Shadowing</span>
              </button>

              <FuriganaModeControl mode={furiganaMode} onChange={setFuriganaMode} />
            </div>
          </div>

          <div className="break-words text-base font-bold leading-snug text-foreground sm:text-lg md:text-xl">
            <FuriganaText text={currentExercise.prompt} mode={furiganaMode} />
          </div>

          <p role="status" aria-live="polite" className="sr-only">
            {selectionAnnouncement}
          </p>

          {/* Options list */}
          {currentExercise.options && currentExercise.options.length > 0 ? (
            <div
              className={
                isTwoColumns ? 'grid grid-cols-2 gap-2.5 sm:gap-3' : 'space-y-2 sm:space-y-2.5'
              }
            >
              {currentExercise.options.map((opt, optIdx) => {
                const isSelected = userAnswers[currentIdx] === optIdx;

                return (
                  <button
                    key={optIdx}
                    type="button"
                    onClick={() => handleSelectOption(optIdx)}
                    aria-pressed={isSelected}
                    className={`flex min-h-[50px] w-full cursor-pointer touch-manipulation select-none items-center justify-between gap-2 rounded-lg border px-3 py-3 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:min-h-[56px] sm:gap-3 sm:px-4 sm:text-base ${
                      isSelected
                        ? 'border-primary bg-primary/10 font-semibold text-primary'
                        : 'border-border-subtle bg-surface text-foreground hover:border-primary/40 hover:bg-surface-elevated'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold sm:h-8 sm:w-8 sm:text-sm ${
                          isSelected
                            ? 'bg-primary text-primary-foreground'
                            : 'border border-border-subtle bg-surface-elevated text-muted-foreground'
                        }`}
                      >
                        {String.fromCharCode(65 + optIdx)}
                      </span>
                      <span className="break-words font-medium leading-relaxed">
                        <FuriganaText text={opt} mode={furiganaMode} />
                      </span>
                    </div>
                    {isSelected && (
                      <CheckCircle2
                        size={18}
                        className="shrink-0 text-primary"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <ErrorState compact title={t('lessons.practice.malformedExercise')} />
          )}

          {/* Footer Controls */}
          <div className="flex items-center justify-between gap-2.5 pt-2 sm:gap-3">
            <button
              type="button"
              onClick={handlePrevExercise}
              disabled={currentIdx === 0}
              className="min-h-11 cursor-pointer touch-manipulation select-none rounded-md border border-border-subtle px-3.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-35 sm:px-4 sm:text-sm"
            >
              {t('lessons.practice.prev')}
            </button>

            {currentIdx < totalExercises - 1 ? (
              <button
                type="button"
                onClick={handleNextExercise}
                disabled={userAnswers[currentIdx] === undefined}
                className="flex min-h-11 flex-1 cursor-pointer touch-manipulation select-none items-center justify-center gap-2 rounded-md bg-primary px-4 text-xs font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-12 sm:text-sm"
              >
                <span>{t('lessons.practice.continueBtn')}</span>
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => finishExercises()}
                disabled={answeredCount < totalExercises}
                className="flex min-h-11 flex-1 cursor-pointer touch-manipulation select-none items-center justify-center gap-2 rounded-md bg-success px-4 text-xs font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-success/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-12 sm:text-sm"
              >
                <CheckCircle2 size={16} aria-hidden="true" />
                <span>{t('lessons.practice.viewResults')}</span>
              </button>
            )}
          </div>
        </div>

        <ShadowingTrainerModal
          isOpen={!!shadowingTarget}
          onClose={() => setShadowingTarget(null)}
          target={shadowingTarget}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 duration-200 animate-in fade-in xl:max-w-3xl 2xl:max-w-4xl 3xl:max-w-5xl">
      {/* Score Hero Banner */}
      <div
        role="status"
        aria-live="polite"
        className={`space-y-3 rounded-lg border p-6 text-center ${
          scoreStats.isPassed
            ? 'border-success/30 bg-success/10 text-foreground'
            : 'border-warning/30 bg-warning/10 text-foreground'
        }`}
      >
        <div className="text-2xl" aria-hidden="true">
          {scoreStats.isPassed ? '✓' : '↻'}
        </div>
        <h3 ref={summaryHeadingRef} tabIndex={-1} className="ds-section-title outline-none">
          {scoreStats.isPassed
            ? t('lessons.practice.passedTitle')
            : t('lessons.practice.retryTitle')}
        </h3>
        <div className="flex items-center justify-center gap-3">
          <span className="text-3xl font-bold tabular-nums text-primary">
            {scoreStats.correctCount} / {scoreStats.totalCount}
          </span>
          <span className="text-sm font-semibold text-muted-foreground">
            ({scoreStats.percentage}%)
          </span>
        </div>
        <p className="mx-auto max-w-md text-xs text-muted-foreground">
          {scoreStats.isPassed ? t('lessons.practice.passedDesc') : t('lessons.practice.retryDesc')}
        </p>
      </div>

      {/* Item-by-item Detailed Review */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            {t('lessons.practice.reviewHeading')}
          </h4>

          <FuriganaModeControl mode={furiganaMode} onChange={setFuriganaMode} />
        </div>

        <div className="space-y-3">
          {activeExercises.map((ex, idx) => {
            const selected = userAnswers[idx];
            let isItemCorrect = practiceAnswerCorrect(ex, selected);
            let userDisplay = 'Tanlanmadi';
            let expectedDisplay = '';

            if (ex.type !== 'sentence-order') {
              if (typeof ex.correctAnswer === 'number') {
                isItemCorrect = selected === ex.correctAnswer;
                expectedDisplay = ex.options ? ex.options[ex.correctAnswer] : '';
              } else {
                isItemCorrect = practiceAnswerCorrect(ex, selected);
                expectedDisplay = String(ex.correctAnswer);
              }
              if (typeof selected === 'number' && ex.options) {
                userDisplay = ex.options[selected] || 'Nomaʼlum';
              }
            } else if (ex.type === 'sentence-order') {
              isItemCorrect = selected === 'correct';
              userDisplay = isItemCorrect ? 'Toʻgʻri ketma-ketlik' : 'Notoʻgʻri ketma-ketlik';
              expectedDisplay = ex.hint || 'Toʻgʻri tartib';
            }

            return (
              <div
                key={ex.id || idx}
                className={`space-y-3 rounded-lg border p-4 sm:p-5 ${
                  isItemCorrect ? 'border-success/25 bg-surface' : 'border-danger/30 bg-danger/5'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-surface-elevated text-xs font-bold text-foreground">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 break-words text-sm font-bold text-foreground sm:text-base">
                      <FuriganaText text={ex.prompt} mode={furiganaMode} />
                    </div>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      isItemCorrect ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'
                    }`}
                  >
                    {isItemCorrect ? (
                      <>
                        <CheckCircle2 size={13} aria-hidden="true" />
                        <span>{t('lessons.practice.correctTag')}</span>
                      </>
                    ) : (
                      <>
                        <XCircle size={13} aria-hidden="true" />
                        <span>{t('lessons.practice.incorrectTag')}</span>
                      </>
                    )}
                  </span>
                </div>

                {/* Answer comparison */}
                <div className="grid grid-cols-1 gap-2 rounded-md bg-surface-elevated p-3 text-xs sm:grid-cols-2">
                  <div>
                    <span className="font-semibold text-muted-foreground">
                      {t('lessons.practice.yourAnswer')}{' '}
                    </span>
                    <span
                      className={`font-semibold ${isItemCorrect ? 'text-success' : 'text-danger'}`}
                    >
                      <FuriganaText text={userDisplay} mode={furiganaMode} />
                    </span>
                  </div>
                  {!isItemCorrect && (
                    <div>
                      <span className="font-semibold text-muted-foreground">
                        {t('lessons.practice.correctAnswer')}{' '}
                      </span>
                      <span className="font-semibold text-success">
                        <FuriganaText text={expectedDisplay} mode={furiganaMode} />
                      </span>
                    </div>
                  )}
                </div>

                {ex.explanation && (
                  <div className="rounded-md border border-border-subtle bg-background/60 p-3 text-xs leading-relaxed text-muted-foreground">
                    <span className="font-semibold text-foreground">
                      {t('lessons.practice.explanationLabel')}{' '}
                    </span>
                    <FuriganaText text={ex.explanation} mode={furiganaMode} />
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      setShadowingTarget({
                        id: `review-${ex.id || idx}`,
                        japanese: ex.prompt,
                        uzbek: ex.explanation,
                        audioUrl: ex.audioUrl,
                      })
                    }
                    className="flex min-h-11 items-center gap-1.5 rounded-md border border-border-subtle bg-surface-elevated px-3 text-xs font-semibold text-muted-foreground transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    title="Ushbu gapni eshitib qaytarish va talaffuzni tekshirish"
                  >
                    <Mic size={13} aria-hidden="true" />
                    <span>Shadowing Mashqi</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Action Buttons: Retry or Proceed */}
      <div className="flex flex-col items-center justify-between gap-3 pt-2 sm:flex-row">
        <button
          type="button"
          onClick={handleRetry}
          className="flex min-h-11 w-full cursor-pointer touch-manipulation select-none items-center justify-center gap-2 rounded-md border border-border-subtle bg-surface px-4 text-xs font-semibold text-foreground transition-colors hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:w-auto sm:text-sm"
        >
          <RotateCcw size={15} aria-hidden="true" />
          <span>{t('lessons.practice.retryButton')}</span>
        </button>

        {onNextStep && (
          <button
            type="button"
            onClick={onNextStep}
            disabled={!scoreStats.isPassed}
            className="flex min-h-11 w-full cursor-pointer touch-manipulation select-none items-center justify-center gap-2 rounded-md bg-primary px-5 text-xs font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto sm:text-sm"
          >
            <span>{t('lessons.practice.nextStepButton')}</span>
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        )}
      </div>

      <ShadowingTrainerModal
        isOpen={!!shadowingTarget}
        onClose={() => setShadowingTarget(null)}
        target={shadowingTarget}
      />
    </div>
  );
};
