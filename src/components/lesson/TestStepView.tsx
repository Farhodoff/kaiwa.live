import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Award, CheckCircle2, XCircle, ChevronRight, RotateCcw, Headphones } from 'lucide-react';
import { TestQuestion } from '../../types/lesson';
import { FuriganaText, FuriganaMode } from '../jlpt/FuriganaText';
import { LessonAudioPlayer } from './LessonAudioPlayer';
import { FuriganaModeControl } from './FuriganaModeControl';
import { useTTS } from '../../hooks/useTTS';
import { useSafeT } from '../../hooks/useSafeT';
import { EmptyState } from '../ui/EmptyState';
import { ErrorState } from '../ui/ErrorState';
import { LoadingState } from '../ui/LoadingState';
import { loadN5Attempt, recordN5Attempt } from '../../services/N5TestAttemptService';

export interface MissedQuestionInfo {
  questionId: string;
  prompt: string;
  userAnswer: string;
  expectedAnswer: string;
  explanation: string;
}

interface TestStepViewProps {
  instructions: string;
  questions: TestQuestion[];
  passingScorePercentage?: number;
  n5StepId?: string;
  attemptUserId?: string;
  onCompleteTest?: (result: {
    score: number;
    total: number;
    percentage: number;
    missedQuestions: MissedQuestionInfo[];
  }) => void;
  onDirtyChange?: (dirty: boolean) => void;
}

export const TestStepView: React.FC<TestStepViewProps> = ({
  instructions,
  questions,
  passingScorePercentage = 75,
  n5StepId,
  attemptUserId = 'guest',
  onCompleteTest,
  onDirtyChange,
}) => {
  const t = useSafeT();
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [isCompleted, setIsCompleted] = useState(false);
  const [attemptSeed, setAttemptSeed] = useState(0);
  const [selection, setSelection] = useState<{ seed: number; questions: TestQuestion[] }>();
  const waitingForQuestions = !!n5StepId && selection?.seed !== attemptSeed;

  useEffect(() => {
    if (!n5StepId) return;
    const controller = new AbortController();
    void loadN5Attempt(n5StepId, attemptUserId, questions, controller.signal).then((selected) => {
      if (!controller.signal.aborted) setSelection({ seed: attemptSeed, questions: selected });
    });
    return () => controller.abort();
  }, [attemptSeed, attemptUserId, n5StepId, questions]);

  const [furiganaMode, setFuriganaMode] = useState<FuriganaMode>('hover');
  const [audioError, setAudioError] = useState('');
  const [speaking, setSpeaking] = useState(false);
  const [selectionAnnouncement, setSelectionAnnouncement] = useState('');
  const summaryHeadingRef = useRef<HTMLHeadingElement | null>(null);

  const { speakText, stopSpeaking, unlockAudio, isPreparingAudio } = useTTS({
    language: 'ja',
    onSpeakStart: () => setSpeaking(true),
    onSpeakEnd: () => setSpeaking(false),
    onSpeakError: () => setAudioError(t('lessons.practice.audioError')),
  });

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

  const activeQuestions = useMemo(() => {
    return (n5StepId && selection ? selection.questions : questions).map((q) => {
      if (!q.options || q.options.length < 2) return q;
      const correctOptionText = q.options[q.correctAnswerIndex];

      const shuffled = [...q.options];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      const newCorrectIdx = shuffled.indexOf(correctOptionText);

      return {
        ...q,
        options: shuffled,
        correctAnswerIndex: newCorrectIdx >= 0 ? newCorrectIdx : q.correctAnswerIndex,
      };
    });
  }, [questions, attemptSeed, n5StepId, selection]);

  const currentQuestion = activeQuestions[currentIdx];
  const totalQuestions = activeQuestions.length;
  const answeredCount = Object.keys(selectedAnswers).length;

  useEffect(() => {
    onDirtyChange?.(!isCompleted && answeredCount > 0);
  }, [isCompleted, answeredCount, onDirtyChange]);

  const isTwoColumns = useMemo(() => {
    if (!currentQuestion?.options || currentQuestion.options.length < 2) return false;
    return currentQuestion.options.every((opt) => opt.length <= 24 && !opt.includes('\n'));
  }, [currentQuestion]);

  const autoAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (autoAdvanceTimerRef.current) {
        clearTimeout(autoAdvanceTimerRef.current);
      }
    };
  }, []);

  const handleSelectOption = (optionIdx: number) => {
    if (isCompleted) return;
    setSelectedAnswers((prev) => ({
      ...prev,
      [currentIdx]: optionIdx,
    }));
    setSelectionAnnouncement(
      t('lessons.practice.selectedFeedback', { option: String.fromCharCode(65 + optionIdx) }),
    );

    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current);
    }

    autoAdvanceTimerRef.current = setTimeout(() => {
      if (currentIdx < totalQuestions - 1) {
        setCurrentIdx((prev) => prev + 1);
      }
    }, 320);
  };

  const handlePrevQuestion = () => {
    if (autoAdvanceTimerRef.current) clearTimeout(autoAdvanceTimerRef.current);
    setCurrentIdx((prev) => Math.max(0, prev - 1));
  };

  const handleNextQuestion = () => {
    if (autoAdvanceTimerRef.current) clearTimeout(autoAdvanceTimerRef.current);
    if (currentIdx < totalQuestions - 1) {
      setCurrentIdx((prev) => prev + 1);
    }
  };

  const handleFinishTest = () => {
    if (isCompleted || totalQuestions === 0 || answeredCount !== totalQuestions) return;
    if (autoAdvanceTimerRef.current) clearTimeout(autoAdvanceTimerRef.current);
    let correctCount = 0;
    const missedQuestions: MissedQuestionInfo[] = [];

    activeQuestions.forEach((q, idx) => {
      if (selectedAnswers[idx] === q.correctAnswerIndex) {
        correctCount++;
      } else {
        missedQuestions.push({
          questionId: q.id,
          prompt: q.question,
          userAnswer: q.options[selectedAnswers[idx]] || 'Tanlanmadi',
          expectedAnswer: q.options[q.correctAnswerIndex],
          explanation: q.explanation,
        });
      }
    });

    const percentage = Math.round((correctCount / totalQuestions) * 100);
    setIsCompleted(true);
    if (n5StepId) {
      recordN5Attempt(n5StepId, attemptUserId, activeQuestions.map(({ id }) => id), correctCount);
    }
    onCompleteTest?.({
      score: correctCount,
      total: totalQuestions,
      percentage,
      missedQuestions,
    });
  };

  const handleRetry = () => {
    setSelectedAnswers({});
    setCurrentIdx(0);
    setIsCompleted(false);
    setAttemptSeed((prev) => prev + 1);
  };

  let score = 0;
  if (isCompleted) {
    activeQuestions.forEach((q, idx) => {
      if (selectedAnswers[idx] === q.correctAnswerIndex) {
        score++;
      }
    });
  }
  const scorePercentage = totalQuestions > 0 ? Math.round((score / totalQuestions) * 100) : 0;
  const isPassed = totalQuestions > 0 && (score / totalQuestions) * 100 >= passingScorePercentage;

  if (waitingForQuestions) return <LoadingState />;

  if (!currentQuestion && !isCompleted) {
    return <EmptyState compact title={t('common.emptyTitle')} />;
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 duration-200 animate-in fade-in xl:max-w-3xl 2xl:max-w-4xl 3xl:max-w-5xl">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-primary">
            <Award size={14} aria-hidden="true" />
            <span>{t('lessons.test.title')}</span>
          </span>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {instructions || t('lessons.test.defaultInstructions')}
          </p>
        </div>
        {!isCompleted && (
          <div className="flex shrink-0 items-center gap-2">
            <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
              {t('lessons.test.answeredBadge', {
                answered: answeredCount,
                total: totalQuestions,
              })}
            </span>
            <div className="rounded-full bg-surface-elevated px-3 py-1 text-xs font-bold tabular-nums text-foreground">
              {currentIdx + 1} / {totalQuestions}
            </div>
          </div>
        )}
      </div>

      {!isCompleted ? (
        <>
          {/* Question Navigator Pills */}
          <div className="scrollbar-none flex items-center gap-1 overflow-x-auto pb-0.5">
            {activeQuestions.map((_, idx) => {
              const isSelected = selectedAnswers[idx] !== undefined;
              const isCurrent = currentIdx === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    if (autoAdvanceTimerRef.current) clearTimeout(autoAdvanceTimerRef.current);
                    setCurrentIdx(idx);
                  }}
                  aria-current={isCurrent ? 'step' : undefined}
                  aria-label={`${idx + 1}-savol`}
                  className={`flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 border-b-2 px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary ${
                    isCurrent
                      ? 'border-primary text-primary'
                      : isSelected
                        ? 'border-transparent text-success'
                        : 'border-transparent text-muted-foreground hover:text-foreground'
                  }`}
                  title={`${idx + 1}-savol`}
                >
                  <span>{idx + 1}</span>
                  {isSelected && (
                    <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Active Question Card */}
          <div className="space-y-5 border-y border-border-subtle py-5 sm:space-y-6 sm:py-6">
            {(currentQuestion.audioUrl || currentQuestion.audioScript) && (
              <div className="space-y-2">
                <div className="flex items-center justify-between rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-warning">
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    <Headphones size={15} aria-hidden="true" />
                    <span>{t('lessons.test.listeningTitle')}</span>
                  </div>
                  <span className="hidden text-[11px] font-medium text-muted-foreground sm:inline">
                    {t('lessons.test.listeningHint')}
                  </span>
                </div>
                {currentQuestion.audioScript ? (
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
                        void speakText(currentQuestion.audioScript!);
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
                  currentQuestion.audioUrl && (
                    <LessonAudioPlayer
                      key={`audio-${currentQuestion.id}-${currentIdx}`}
                      audioUrl={currentQuestion.audioUrl}
                      audioTitle={currentQuestion.audioTitle || t('lessons.test.listeningTitle')}
                    />
                  )
                )}
              </div>
            )}

            {/* Prompt Header with Furigana Peek Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-2">
              <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                {currentQuestion.audioUrl || currentQuestion.audioScript
                  ? t('lessons.practice.questionAudioLabel')
                  : t('lessons.practice.questionTextLabel')}
              </span>

              <FuriganaModeControl mode={furiganaMode} onChange={setFuriganaMode} />
            </div>

            <div className="break-words text-base font-bold leading-snug text-foreground sm:text-lg md:text-xl">
              <FuriganaText text={currentQuestion.question} mode={furiganaMode} />
            </div>

            <p role="status" aria-live="polite" className="sr-only">
              {selectionAnnouncement}
            </p>

            {currentQuestion.options && currentQuestion.options.length > 0 ? (
              <div
                className={
                  isTwoColumns ? 'grid grid-cols-2 gap-2.5 sm:gap-3' : 'space-y-2 sm:space-y-2.5'
                }
              >
                {currentQuestion.options.map((opt, optIdx) => {
                  const isSelected = selectedAnswers[currentIdx] === optIdx;
                  return (
                    <button
                      key={optIdx}
                      type="button"
                      onClick={() => handleSelectOption(optIdx)}
                      aria-pressed={isSelected}
                      className={`flex min-h-[50px] w-full cursor-pointer touch-manipulation select-none items-center justify-between gap-2 rounded-lg border px-3 py-3 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:min-h-[56px] sm:gap-3 sm:px-4 sm:text-base ${
                        isSelected
                          ? 'border-primary bg-primary/10 font-semibold text-primary'
                          : 'border-border-subtle bg-surface text-foreground hover:bg-surface-elevated'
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

            {/* Footer Nav Controls */}
            <div className="flex items-center justify-between gap-2.5 pt-2 sm:gap-3">
              <button
                type="button"
                onClick={handlePrevQuestion}
                disabled={currentIdx === 0}
                className="min-h-11 cursor-pointer touch-manipulation select-none rounded-md border border-border-subtle px-3.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-35 sm:px-4 sm:text-sm"
              >
                {t('lessons.test.prev')}
              </button>

              {currentIdx < totalQuestions - 1 ? (
                <button
                  type="button"
                  onClick={handleNextQuestion}
                  disabled={selectedAnswers[currentIdx] === undefined}
                  className="flex min-h-11 flex-1 cursor-pointer touch-manipulation select-none items-center justify-center gap-2 rounded-md bg-primary px-4 text-xs font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-12 sm:text-sm"
                >
                  <span>{t('lessons.test.continueBtn')}</span>
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleFinishTest}
                  disabled={answeredCount < totalQuestions}
                  className="flex min-h-11 flex-1 cursor-pointer touch-manipulation select-none items-center justify-center gap-2 rounded-md bg-success px-4 text-xs font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-success/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-12 sm:text-sm"
                >
                  <CheckCircle2 size={16} aria-hidden="true" />
                  <span>{t('lessons.test.finishBtn')}</span>
                </button>
              )}
            </div>
          </div>
        </>
      ) : (
        <div className="space-y-6">
          {/* Score Hero Banner */}
          <div
            role="status"
            aria-live="polite"
            className={`space-y-3 rounded-lg border p-6 text-center ${
              isPassed
                ? 'border-success/30 bg-success/10 text-foreground'
                : 'border-warning/30 bg-warning/10 text-foreground'
            }`}
          >
            <div className="text-2xl" aria-hidden="true">
              {isPassed ? '✓' : '↻'}
            </div>
            <h3 ref={summaryHeadingRef} tabIndex={-1} className="ds-section-title outline-none">
              {isPassed ? t('lessons.test.passedTitle') : t('lessons.test.retryTitle')}
            </h3>
            <div className="flex items-center justify-center gap-3">
              <span className="text-3xl font-bold tabular-nums text-primary">
                {score} / {totalQuestions}
              </span>
              <span className="text-sm font-semibold text-muted-foreground">
                ({scorePercentage}%)
              </span>
            </div>
            <p className="mx-auto max-w-md text-xs text-muted-foreground">
              {isPassed ? t('lessons.test.passedDesc') : t('lessons.test.retryDesc')}
            </p>
          </div>

          {/* Question by Question Review */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {t('lessons.test.reviewHeading')}
              </h4>

              <FuriganaModeControl mode={furiganaMode} onChange={setFuriganaMode} />
            </div>

            {activeQuestions.map((q, qIdx) => {
              const userAnswer = selectedAnswers[qIdx];
              const isUserCorrect = userAnswer === q.correctAnswerIndex;

              return (
                <div
                  key={qIdx}
                  className={`space-y-2 rounded-lg border p-4 ${
                    isUserCorrect ? 'border-success/30 bg-surface' : 'border-danger/30 bg-danger/5'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 break-words text-xs font-bold text-foreground sm:text-sm">
                      {qIdx + 1}. <FuriganaText text={q.question} mode={furiganaMode} />
                    </div>
                    {isUserCorrect ? (
                      <span className="flex shrink-0 items-center gap-1 text-xs font-bold text-success">
                        <CheckCircle2 size={14} aria-hidden="true" /> {t('lessons.test.correctTag')}
                      </span>
                    ) : (
                      <span className="flex shrink-0 items-center gap-1 text-xs font-bold text-danger">
                        <XCircle size={14} aria-hidden="true" /> {t('lessons.test.incorrectTag')}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1 border-t border-border-subtle pt-2 text-xs text-muted-foreground">
                    <div>
                      <span className="font-semibold text-foreground">
                        {t('lessons.test.correctAnswer')}{' '}
                      </span>
                      <span className="font-bold text-success">
                        <FuriganaText text={q.options[q.correctAnswerIndex]} mode={furiganaMode} />
                      </span>
                    </div>
                    {q.explanation && (
                      <div className="mt-0.5 text-[11px] text-muted-foreground">
                        <FuriganaText text={q.explanation} mode={furiganaMode} />
                      </div>
                    )}
                    {(q.audioTranscript || q.audioScript) && (
                      <p>
                        <span className="font-semibold">{t('lessons.test.scriptLabel')} </span>
                        <FuriganaText
                          text={q.audioTranscript || q.audioScript || ''}
                          mode={furiganaMode}
                        />
                      </p>
                    )}
                    {q.audioUrl && (
                      <div className="pt-2">
                        <LessonAudioPlayer
                          audioUrl={q.audioUrl}
                          audioTitle={q.audioTitle || t('lessons.test.listeningTitle')}
                          className="!p-2.5 text-xs"
                        />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {!isPassed && (
            <button
              type="button"
              onClick={handleRetry}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-border-subtle bg-surface py-3 text-xs font-semibold text-foreground transition-colors hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>{t('lessons.test.retryButton')}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
