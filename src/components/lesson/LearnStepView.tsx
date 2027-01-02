import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Volume2,
  BookOpen,
  CheckCircle2,
  Info,
  Lightbulb,
  MessageSquare,
  Play,
  Pause,
  Disc,
  Mic,
} from 'lucide-react';
import { LearnContent, Lesson, LessonKanji, SupportedLanguage } from '../../types/lesson';
import { speakText, speakJapaneseText } from '../../utils/audioTts';
import { FuriganaText } from '../jlpt/FuriganaText';
import { ListeningAudioSyncService } from '../../services/ListeningAudioSyncService';
import { resolveAudioUrl } from '../../utils/audioUrl';
import { LessonKanjiService, LessonKanjiProgress } from '../../services/LessonKanjiService';
import { KanjiStrokeOrderModal } from '../jlpt/KanjiStrokeOrderModal';
import { ShadowingTrainerModal, ShadowingTarget } from '../speaking/ShadowingTrainerModal';
import { useSafeT } from '../../hooks/useSafeT';

const formatAudioTime = (seconds: number) => {
  if (isNaN(seconds) || seconds <= 0) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};

interface LearnStepViewProps {
  content: LearnContent;
  language: SupportedLanguage;
  lesson?: Lesson;
  userId?: string;
  preview?: boolean;
}

export const LearnStepView: React.FC<LearnStepViewProps> = ({
  content,
  language,
  lesson,
  userId = 'guest',
  preview = false,
}) => {
  const t = useSafeT();
  const [activeTab, setActiveTab] = useState<'all' | 'vocab' | 'grammar' | 'kanji' | 'dialogue'>(
    'all',
  );
  const [visibleVocabulary, setVisibleVocabulary] = useState(12);
  useEffect(() => setVisibleVocabulary(12), [content]);
  const lessonKanji = useMemo<LessonKanji[]>(
    () => (lesson ? LessonKanjiService.getLessonKanji(lesson) : []),
    [lesson],
  );
  const [kanjiProgress, setKanjiProgress] = useState<LessonKanjiProgress[]>([]);
  const [strokeModalKanji, setStrokeModalKanji] = useState<LessonKanji | null>(null);
  const [shadowingTarget, setShadowingTarget] = useState<ShadowingTarget | null>(null);

  useEffect(() => {
    if (preview || !lesson || lessonKanji.length === 0) {
      setKanjiProgress([]);
      return;
    }
    setKanjiProgress(LessonKanjiService.getLessonProgress(userId, lesson.id, lessonKanji));
    void LessonKanjiService.syncProgressFromDatabase(userId, lesson.id).then((remoteProgress) => {
      if (remoteProgress.length > 0) setKanjiProgress(remoteProgress);
    });
  }, [lesson, lessonKanji, userId, preview]);

  const getKanjiProgress = (kanji: string) =>
    kanjiProgress.find((progress) => progress.kanji === kanji);

  const handleKanjiReview = (kanji: string, result: 'correct' | 'incorrect') => {
    if (preview || !lesson) return;
    const progress = LessonKanjiService.recordReview(userId, lesson.id, kanji, result);
    setKanjiProgress((current) => [...current.filter((item) => item.kanji !== kanji), progress]);
    void LessonKanjiService.syncProgress(userId, progress);
  };
  const [playingLineIdx, setPlayingLineIdx] = useState<number | null>(null);
  const [isAutoPlayingDialogue, setIsAutoPlayingDialogue] = useState(false);
  const autoPlayTimeoutRef = useRef<any>(null);

  // Studio MP3 CD Audio Player State
  const studioAudioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlayingStudioAudio, setIsPlayingStudioAudio] = useState(false);
  const [studioAudioCurrentTime, setStudioAudioCurrentTime] = useState(0);
  const [studioAudioDuration, setStudioAudioDuration] = useState(0);
  const [studioPlaybackRate, setStudioPlaybackRate] = useState<number>(1.0);
  const [studioAudioError, setStudioAudioError] = useState('');

  useEffect(() => {
    return () => {
      if (autoPlayTimeoutRef.current) clearTimeout(autoPlayTimeoutRef.current);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      if (studioAudioRef.current) {
        studioAudioRef.current.pause();
        studioAudioRef.current.src = '';
        studioAudioRef.current = null;
      }
    };
  }, []);

  const activeLineRef = useRef<HTMLDivElement | null>(null);

  // Auto-scroll active dialogue line into view smoothly
  useEffect(() => {
    if (playingLineIdx !== null && activeLineRef.current) {
      activeLineRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }, [playingLineIdx]);

  const dialogueLineSegments = useMemo(() => {
    if (!content.dialogue?.lines) return [];
    return ListeningAudioSyncService.calculateLineTimeSegments(
      content.dialogue.lines,
      studioAudioDuration || (studioAudioRef.current?.duration ?? 0),
    );
  }, [content.dialogue?.lines, studioAudioDuration]);

  // Stop audio on content change
  useEffect(() => {
    if (studioAudioRef.current) {
      studioAudioRef.current.pause();
      studioAudioRef.current = null;
    }
    setIsPlayingStudioAudio(false);
    setStudioAudioCurrentTime(0);
    setStudioAudioDuration(0);
    setStudioAudioError('');
  }, [content]);

  const handleSpeak = (text: string) => {
    if (language === 'ja') {
      speakJapaneseText(text);
    } else {
      speakText(text, 'en-US');
    }
  };

  const handleSeekStudioToLine = (idx: number) => {
    if (!content.dialogue?.audioUrl || !content.dialogue.lines) return;

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (autoPlayTimeoutRef.current) {
      clearTimeout(autoPlayTimeoutRef.current);
      autoPlayTimeoutRef.current = null;
    }
    setIsAutoPlayingDialogue(false);

    const startTime = ListeningAudioSyncService.getLineStartTime(
      content.dialogue.lines,
      idx,
      studioAudioRef.current?.duration || studioAudioDuration || 0,
    );

    if (!studioAudioRef.current) {
      const audio = new Audio(resolveAudioUrl(content.dialogue.audioUrl));
      audio.playbackRate = studioPlaybackRate;
      studioAudioRef.current = audio;

      audio.ontimeupdate = () => {
        setStudioAudioCurrentTime(audio.currentTime);
        if (content.dialogue?.lines && content.dialogue.lines.length > 0) {
          const activeIdx = ListeningAudioSyncService.getActiveLineIndex(
            content.dialogue.lines,
            audio.currentTime,
            audio.duration || 0,
          );
          setPlayingLineIdx(activeIdx);
        }
      };
      audio.onloadedmetadata = () => {
        if (!isNaN(audio.duration)) {
          setStudioAudioDuration(audio.duration);
        }
        audio.currentTime = startTime;
        setStudioAudioCurrentTime(startTime);
        setPlayingLineIdx(idx);
      };
      audio.onended = () => {
        setIsPlayingStudioAudio(false);
        setStudioAudioCurrentTime(0);
        setPlayingLineIdx(null);
      };
      audio.onerror = () => {
        setIsPlayingStudioAudio(false);
      };
    }

    const audio = studioAudioRef.current;
    audio.playbackRate = studioPlaybackRate;
    audio.currentTime = startTime;
    setStudioAudioCurrentTime(startTime);
    setPlayingLineIdx(idx);

    audio
      .play()
      .then(() => {
        setIsPlayingStudioAudio(true);
      })
      .catch(() => {
        setIsPlayingStudioAudio(false);
      });
  };

  const handlePlaySingleLine = (idx: number, text: string) => {
    if (content.dialogue?.audioUrl && isPlayingStudioAudio && studioAudioRef.current) {
      handleSeekStudioToLine(idx);
      return;
    }

    if (isPlayingStudioAudio && studioAudioRef.current) {
      studioAudioRef.current.pause();
      setIsPlayingStudioAudio(false);
    }
    if (isAutoPlayingDialogue) {
      setIsAutoPlayingDialogue(false);
      if (autoPlayTimeoutRef.current) clearTimeout(autoPlayTimeoutRef.current);
    }
    setPlayingLineIdx(idx);
    speakJapaneseText(text);
    setTimeout(
      () => {
        setPlayingLineIdx((curr) => (curr === idx ? null : curr));
      },
      Math.max(2000, text.length * 180),
    );
  };

  const handleToggleStudioAudio = () => {
    if (!content.dialogue?.audioUrl) return;

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (autoPlayTimeoutRef.current) {
      clearTimeout(autoPlayTimeoutRef.current);
      autoPlayTimeoutRef.current = null;
    }
    setIsAutoPlayingDialogue(false);
    setPlayingLineIdx(null);

    if (isPlayingStudioAudio && studioAudioRef.current) {
      studioAudioRef.current.pause();
      setIsPlayingStudioAudio(false);
      return;
    }

    if (!studioAudioRef.current) {
      const audio = new Audio(resolveAudioUrl(content.dialogue.audioUrl));
      audio.playbackRate = studioPlaybackRate;
      studioAudioRef.current = audio;

      audio.ontimeupdate = () => {
        setStudioAudioCurrentTime(audio.currentTime);
        if (content.dialogue?.lines && content.dialogue.lines.length > 0) {
          const activeIdx = ListeningAudioSyncService.getActiveLineIndex(
            content.dialogue.lines,
            audio.currentTime,
            audio.duration || 0,
          );
          setPlayingLineIdx(activeIdx);
        }
      };
      audio.onloadedmetadata = () => {
        if (!isNaN(audio.duration)) {
          setStudioAudioDuration(audio.duration);
        }
      };
      audio.onended = () => {
        setIsPlayingStudioAudio(false);
        setStudioAudioCurrentTime(0);
        setPlayingLineIdx(null);
      };
      audio.onerror = () => {
        setIsPlayingStudioAudio(false);
        setStudioAudioError(t('lessons.learn.studioAudioError'));
      };
    }

    const audio = studioAudioRef.current;
    audio.playbackRate = studioPlaybackRate;
    setStudioAudioError('');
    audio
      .play()
      .then(() => {
        setIsPlayingStudioAudio(true);
      })
      .catch(() => {
        setIsPlayingStudioAudio(false);
        setStudioAudioError(t('lessons.learn.studioAudioError'));
      });
  };

  const handleSeekStudioAudio = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = parseFloat(e.target.value);
    setStudioAudioCurrentTime(newTime);
    if (studioAudioRef.current) {
      studioAudioRef.current.currentTime = newTime;
    }
  };

  const handleTogglePlaybackRate = () => {
    const nextRate = studioPlaybackRate === 1.0 ? 0.8 : studioPlaybackRate === 0.8 ? 1.2 : 1.0;
    setStudioPlaybackRate(nextRate);
    if (studioAudioRef.current) {
      studioAudioRef.current.playbackRate = nextRate;
    }
  };

  const handleTogglePlayAllDialogue = () => {
    if (content.dialogue?.audioUrl) {
      handleToggleStudioAudio();
      return;
    }

    if (isAutoPlayingDialogue) {
      setIsAutoPlayingDialogue(false);
      setPlayingLineIdx(null);
      if (autoPlayTimeoutRef.current) clearTimeout(autoPlayTimeoutRef.current);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      return;
    }

    if (!content.dialogue || content.dialogue.lines.length === 0) return;

    setIsAutoPlayingDialogue(true);
    let currentIdx = 0;

    const playNext = () => {
      if (!content.dialogue || currentIdx >= content.dialogue.lines.length) {
        setIsAutoPlayingDialogue(false);
        setPlayingLineIdx(null);
        return;
      }

      const line = content.dialogue.lines[currentIdx];
      setPlayingLineIdx(currentIdx);
      speakJapaneseText(line.japanese);

      const durationMs = Math.max(2200, line.japanese.length * 180 + 1000);
      currentIdx++;
      autoPlayTimeoutRef.current = setTimeout(playNext, durationMs);
    };

    playNext();
  };

  const isDialoguePlaying = isPlayingStudioAudio || isAutoPlayingDialogue;

  return (
    <div className="mx-auto max-w-3xl space-y-8 duration-200 animate-in fade-in xl:max-w-4xl 2xl:max-w-5xl 3xl:max-w-6xl">
      {/* Header / Intro Card */}
      <div className="border-b border-border-subtle pb-6">
        <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-primary">
          <BookOpen size={16} aria-hidden="true" />
          <span>{content.subtitle || t('lessons.learn.defaultSubtitle')}</span>
        </div>
        <h2 className="mb-2 break-words text-2xl font-bold tracking-tight text-foreground sm:mb-3 md:text-3xl">
          <FuriganaText text={content.title} />
        </h2>
        <p className="break-words text-xs leading-relaxed text-muted-foreground sm:text-sm">
          <FuriganaText text={content.explanation} />
        </p>

        {/* Key Takeaways */}
        {content.keyPoints && content.keyPoints.length > 0 && (
          <div className="mt-5 space-y-2 border-l-2 border-primary pl-4">
            <div className="flex items-center gap-1.5 text-xs font-bold text-primary">
              <Lightbulb size={14} aria-hidden="true" />
              <span>{t('lessons.learn.keyPointsTitle')}</span>
            </div>
            <ul className="space-y-1.5">
              {content.keyPoints.map((point, idx) => (
                <li key={idx} className="flex items-start gap-2 text-xs text-foreground/90">
                  <CheckCircle2
                    size={13}
                    className="mt-0.5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span className="break-words">
                    <FuriganaText text={point} />
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Filter Tabs if multiple sections exist */}
      {((content.vocabulary && content.grammarRules) ||
        content.dialogue ||
        lessonKanji.length > 0) && (
        <div className="scrollbar-none flex touch-pan-x items-center overflow-x-auto border-b border-border-subtle">
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            aria-pressed={activeTab === 'all'}
            className={`min-h-11 shrink-0 cursor-pointer touch-manipulation select-none border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary sm:px-3.5 ${
              activeTab === 'all'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {t('lessons.learn.tabAll')}
          </button>
          {lessonKanji.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('kanji')}
              aria-pressed={activeTab === 'kanji'}
              className={`min-h-11 shrink-0 cursor-pointer touch-manipulation select-none border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary sm:px-3.5 ${
                activeTab === 'kanji'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              {t('lessons.learn.tabKanji', { count: lessonKanji.length })}
            </button>
          )}
          {content.vocabulary && content.vocabulary.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('vocab')}
              aria-pressed={activeTab === 'vocab'}
              className={`min-h-11 shrink-0 cursor-pointer touch-manipulation select-none border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary sm:px-3.5 ${
                activeTab === 'vocab'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              {t('lessons.learn.tabVocab', { count: content.vocabulary.length })}
            </button>
          )}
          {content.grammarRules && content.grammarRules.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('grammar')}
              aria-pressed={activeTab === 'grammar'}
              className={`min-h-11 shrink-0 cursor-pointer touch-manipulation select-none border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary sm:px-3.5 ${
                activeTab === 'grammar'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              {t('lessons.learn.tabGrammar', { count: content.grammarRules.length })}
            </button>
          )}
          {content.dialogue && (
            <button
              type="button"
              onClick={() => setActiveTab('dialogue')}
              aria-pressed={activeTab === 'dialogue'}
              className={`flex min-h-11 shrink-0 cursor-pointer touch-manipulation select-none items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary sm:px-3.5 ${
                activeTab === 'dialogue'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              <MessageSquare size={13} aria-hidden="true" />
              <span>
                {t('lessons.learn.tabDialogue', { count: content.dialogue.lines.length })}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Kanji Section */}
      {(activeTab === 'all' || activeTab === 'kanji') && lessonKanji.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-foreground">
              <span>🈴 {t('lessons.learn.kanjiSectionTitle')}</span>
              <span className="text-xs font-normal text-muted-foreground">
                ({lessonKanji.length})
              </span>
            </h3>
            <span className="text-xs text-muted-foreground">
              {t('lessons.learn.kanjiMasteryHint')}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {lessonKanji.map((item) => {
              const progress = getKanjiProgress(item.kanji);
              return (
                <div
                  key={item.kanji}
                  className="rounded-2xl border border-border bg-card p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="text-4xl font-black leading-none text-primary">
                        {item.kanji}
                      </div>
                      <div className="space-y-0.5">
                        <div className="text-sm font-bold text-foreground">{item.meaningUz}</div>
                        {item.onyomi && (
                          <div className="text-xs text-muted-foreground">On: {item.onyomi}</div>
                        )}
                        {item.kunyomi && (
                          <div className="text-xs text-muted-foreground">Kun: {item.kunyomi}</div>
                        )}
                        {item.strokeCount && (
                          <div className="text-[11px] text-muted-foreground">
                            Chiziqlar: {item.strokeCount}
                          </div>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => handleSpeak(item.kanji)}
                      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-secondary/80 text-muted-foreground transition-all hover:bg-primary/15 hover:text-primary"
                      title="Kanji talaffuzini eshitish"
                      aria-label={`Kanji talaffuzi: ${item.kanji}`}
                    >
                      <Volume2 size={16} />
                    </button>
                  </div>

                  {item.examples && item.examples.length > 0 && (
                    <div className="mt-3 border-t border-border/60 pt-2.5 text-xs text-muted-foreground">
                      {item.examples.slice(0, 2).map((example) => (
                        <div
                          key={`${item.kanji}-${example.word}`}
                          className="flex justify-between gap-2"
                        >
                          <span className="font-semibold text-foreground">
                            <FuriganaText text={example.word} />{' '}
                            <span className="font-normal text-primary">{example.reading}</span>
                          </span>
                          <span className="text-right">{example.meaning}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`text-xs font-bold ${
                        progress?.mastered ? 'text-success' : 'text-muted-foreground'
                      }`}
                    >
                      {progress?.mastered
                        ? t('lessons.learn.kanjiMastered')
                        : progress
                          ? t('lessons.learn.kanjiAttempts', {
                              correct: progress.correctAttempts,
                              attempts: progress.attempts,
                            })
                          : t('lessons.learn.kanjiNotViewed')}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setStrokeModalKanji(item)}
                        className="min-h-11 rounded-md border border-primary/30 px-2.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        {t('lessons.learn.strokeOrder')}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleKanjiReview(item.kanji, 'incorrect')}
                        className="min-h-11 rounded-md border border-border-subtle px-2.5 text-xs font-semibold text-muted-foreground transition-colors hover:border-danger/50 hover:text-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        {t('lessons.learn.reviewAgain')}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleKanjiReview(item.kanji, 'correct')}
                        className="min-h-11 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        {t('lessons.learn.iKnowThis')}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {strokeModalKanji && (
        <KanjiStrokeOrderModal
          kanji={strokeModalKanji.kanji}
          meaningUz={strokeModalKanji.meaningUz}
          onyomi={strokeModalKanji.onyomi || '-'}
          kunyomi={strokeModalKanji.kunyomi || '-'}
          strokeCount={strokeModalKanji.strokeCount || 1}
          level={lesson?.level || 'N5'}
          isOpen
          onClose={() => setStrokeModalKanji(null)}
        />
      )}

      {/* Vocabulary Section */}
      {(activeTab === 'all' || activeTab === 'vocab') &&
        content.vocabulary &&
        content.vocabulary.length > 0 && (
          <div className="space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-foreground">
              <span>📚 {t('lessons.learn.vocabSectionTitle')}</span>
              <span className="text-xs font-normal text-muted-foreground">
                ({content.vocabulary.length})
              </span>
            </h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {content.vocabulary.slice(0, visibleVocabulary).map((vocab, idx) => (
                <div
                  key={idx}
                  className="group flex flex-col justify-between border-b border-border px-1 py-4 transition-colors hover:border-primary/50 sm:px-3"
                >
                  <div>
                    <div className="mb-1 flex items-start justify-between gap-2">
                      <div>
                        <div className="text-lg font-black text-foreground">
                          <FuriganaText text={vocab.term} />
                        </div>
                        {vocab.reading && (
                          <div className="text-xs font-medium text-primary">{vocab.reading}</div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSpeak(vocab.term)}
                        className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md bg-surface-elevated text-muted-foreground transition-colors hover:bg-primary/15 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                        title="Talaffuzni eshitish"
                        aria-label={`Talaffuz: ${vocab.term}`}
                      >
                        <Volume2 size={16} aria-hidden="true" />
                      </button>
                    </div>
                    <div className="mt-1 text-sm font-medium text-foreground/80">
                      {vocab.meaning}
                    </div>
                  </div>

                  {vocab.exampleSentence && (
                    <div className="mt-3 border-t border-border/60 pt-2.5 text-xs text-muted-foreground">
                      <div className="flex items-center justify-between font-medium text-foreground/90">
                        <span>
                          <FuriganaText text={vocab.exampleSentence} />
                        </span>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            onClick={() => handleSpeak(vocab.exampleSentence!)}
                            className="p-0.5 text-muted-foreground transition-colors hover:text-primary"
                            title="Jumlani tinglash"
                          >
                            <Volume2 size={12} />
                          </button>
                          <button
                            onClick={() =>
                              setShadowingTarget({
                                id: `vocab-ex-${vocab.term}`,
                                japanese: vocab.exampleSentence!,
                                uzbek: vocab.exampleTranslation,
                              })
                            }
                            className="p-0.5 text-muted-foreground transition-colors hover:text-primary"
                            title="Shadowing: talaffuzni qaytarish va solishtirish"
                            aria-label="Shadowing mashqi"
                          >
                            <Mic size={12} />
                          </button>
                        </div>
                      </div>
                      {vocab.exampleTranslation && (
                        <div className="mt-0.5 text-[11px] text-muted-foreground">
                          {vocab.exampleTranslation}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
            {visibleVocabulary < content.vocabulary.length && (
              <button
                type="button"
                onClick={() => setVisibleVocabulary((count) => count + 12)}
                className="min-h-11 rounded-md border border-border-subtle bg-surface px-4 text-sm font-semibold text-foreground transition-colors hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {t('lessons.learn.nextWords', {
                  count: Math.min(12, content.vocabulary.length - visibleVocabulary),
                })}
              </button>
            )}
          </div>
        )}

      {activeTab === 'all' && content.kanji && content.kanji.length > 0 && (
        <section aria-label={t('lessons.learn.lessonKanjiSection')} className="space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-foreground">
            🈷️ {t('lessons.learn.lessonKanjiSection')}
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {content.kanji.map((item) => (
              <article key={item.id} className="border-b border-border-subtle px-1 py-4 sm:px-3">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-5xl font-black" lang="ja">
                      {item.kanji}
                    </div>
                    <div className="mt-2 text-sm font-semibold">{item.meanings.join(' · ')}</div>
                  </div>
                  {item.strokeOrderAsset || item.strokeOrderUrl ? (
                    <img
                      src={item.strokeOrderUrl || item.strokeOrderAsset?.split('#')[0]}
                      alt={`${item.kanji} kanji stroke order`}
                      className="h-20 w-20 rounded-lg border border-border-subtle object-contain"
                      onError={(event) => {
                        event.currentTarget.style.display = 'none';
                      }}
                    />
                  ) : (
                    <div
                      aria-label={t('lessons.learn.noStrokePreview')}
                      className="grid h-20 w-20 place-items-center rounded-lg bg-surface-elevated text-4xl"
                    >
                      {item.kanji}
                    </div>
                  )}
                </div>
                <p className="mt-3 text-xs text-muted-foreground">
                  音読み: {item.onyomi.join('、')}　訓読み: {item.kunyomi.join('、')}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t('lessons.learn.kanjiStrokesFull', {
                    count: item.strokeCount,
                    level: item.jlptLevel,
                  })}
                </p>
                <ul className="mt-2 space-y-1 text-sm">
                  {item.exampleWords.map((word) => (
                    <li key={`${item.id}-${word.word}`}>
                      <strong>{word.word}</strong> ({word.reading}) — {word.meaning}
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-sm font-medium">
                  <FuriganaText text={item.exampleSentence} />
                </p>
                <p className="text-xs text-muted-foreground">{item.exampleTranslation}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Grammar Section */}
      {(activeTab === 'all' || activeTab === 'grammar') &&
        content.grammarRules &&
        content.grammarRules.length > 0 && (
          <div className="space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-foreground">
              <span>📖 {t('lessons.learn.grammarSectionTitle')}</span>
            </h3>

            <div className="space-y-3">
              {content.grammarRules.map((grammar, idx) => (
                <div
                  key={idx}
                  className="space-y-3 border-b border-border-subtle px-1 py-5 sm:px-3"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-primary">
                      {t('lessons.learn.patternLabel', { index: idx + 1 })}
                    </span>
                    <div className="text-base font-bold text-foreground">
                      <FuriganaText text={grammar.pattern} />
                    </div>
                  </div>

                  <div className="text-xs font-semibold text-primary/90">
                    {t('lessons.learn.meaningLabel')}{' '}
                    <span className="font-normal text-foreground">{grammar.meaning}</span>
                  </div>

                  {grammar.usageNotes && (
                    <p className="border-l-2 border-border-subtle pl-3 text-xs text-muted-foreground">
                      <FuriganaText text={grammar.usageNotes} />
                    </p>
                  )}

                  {grammar.examples && grammar.examples.length > 0 && (
                    <div className="space-y-2 border-t border-border-subtle pt-2">
                      <div className="text-xs font-bold text-muted-foreground">
                        {t('lessons.learn.examplesLabel')}
                      </div>
                      {grammar.examples.map((ex, exIdx) => (
                        <div
                          key={exIdx}
                          className="flex items-start justify-between gap-2 border-b border-border/60 py-2.5 text-xs last:border-0"
                        >
                          <div>
                            <div className="font-semibold text-foreground">
                              <FuriganaText text={ex.sentence} />
                            </div>
                            <div className="mt-0.5 text-[11px] text-muted-foreground">
                              {ex.translation}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              onClick={() => handleSpeak(ex.sentence)}
                              className="p-1 text-muted-foreground transition-all hover:text-primary"
                              title="Tinglash"
                            >
                              <Volume2 size={14} />
                            </button>
                            <button
                              onClick={() =>
                                setShadowingTarget({
                                  id: `grammar-ex-${idx}-${exIdx}`,
                                  japanese: ex.sentence,
                                  uzbek: ex.translation,
                                })
                              }
                              className="p-1 text-muted-foreground transition-all hover:text-primary"
                              title="Shadowing: talaffuzni qaytarib tekshirish"
                              aria-label="Shadowing mashqi"
                            >
                              <Mic size={14} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

      {/* Dialogue / Kaiwa Section */}
      {(activeTab === 'all' || activeTab === 'dialogue') &&
        content.dialogue &&
        content.dialogue.lines &&
        content.dialogue.lines.length > 0 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="flex items-center gap-2 text-sm font-black uppercase tracking-wider text-foreground">
                <MessageSquare size={16} className="text-primary" />
                <span>💬 Amaliy Dialog (Kaiwa)</span>
                {content.dialogue.title && (
                  <span className="text-xs font-semibold text-muted-foreground">
                    — {content.dialogue.title}
                  </span>
                )}
              </h3>

              <button
                type="button"
                onClick={handleTogglePlayAllDialogue}
                className={`inline-flex min-h-11 items-center gap-2 rounded-md px-3.5 text-xs font-semibold shadow-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  isDialoguePlaying
                    ? 'bg-danger text-primary-foreground hover:bg-danger/90'
                    : 'bg-primary text-primary-foreground hover:bg-primary/90'
                }`}
                title={
                  isDialoguePlaying
                    ? t('lessons.learn.stopAudio')
                    : t('lessons.learn.playAllDialogue')
                }
              >
                {isDialoguePlaying ? (
                  <>
                    <Pause size={14} aria-hidden="true" />
                    <span>{t('lessons.learn.stopAudio')}</span>
                  </>
                ) : (
                  <>
                    <Play size={14} aria-hidden="true" />
                    <span>
                      {content.dialogue.audioUrl
                        ? t('lessons.learn.playCdAudio')
                        : t('lessons.learn.playAllDialogue')}
                    </span>
                  </>
                )}
              </button>
            </div>

            {/* Authentic Studio Audio Player Bar */}
            {content.dialogue.audioUrl && (
              <div className="flex flex-col items-stretch justify-between gap-3 rounded-2xl border border-primary/25 bg-gradient-to-r from-primary/10 via-primary/5 to-card p-3 shadow-sm sm:flex-row sm:items-center sm:p-4">
                <div className="flex items-center gap-3">
                  <button
                    onClick={handleToggleStudioAudio}
                    aria-label={
                      isPlayingStudioAudio ? "To'xtatish" : 'Studiyaviy CD audioni tinglash'
                    }
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-md transition-all hover:scale-105 active:scale-95"
                  >
                    {isPlayingStudioAudio ? (
                      <Pause size={20} />
                    ) : (
                      <Play size={20} className="ml-0.5" />
                    )}
                  </button>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
                        <Disc
                          size={12}
                          className={isPlayingStudioAudio ? 'animate-spin' : ''}
                          aria-hidden="true"
                        />
                        {t('lessons.learn.studioCdBadge')}
                      </span>
                      <span className="font-mono text-xs font-bold text-muted-foreground">
                        {formatAudioTime(studioAudioCurrentTime)} /{' '}
                        {formatAudioTime(studioAudioDuration)}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs font-semibold text-foreground">
                      {content.dialogue.titleJa || content.dialogue.title}
                    </p>
                  </div>
                </div>

                <div className="flex flex-1 items-center gap-3 sm:max-w-xs">
                  <input
                    type="range"
                    min="0"
                    max={studioAudioDuration || 100}
                    step="0.1"
                    value={studioAudioCurrentTime}
                    onChange={handleSeekStudioAudio}
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-border accent-primary"
                    aria-label="Audio progress"
                  />
                  <button
                    type="button"
                    onClick={handleTogglePlaybackRate}
                    className="min-h-11 shrink-0 rounded-md border border-border-subtle bg-surface px-3 font-mono text-xs font-bold text-foreground transition-colors hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    title="Ijro tezligi"
                  >
                    {studioPlaybackRate}x
                  </button>
                </div>
              </div>
            )}

            {studioAudioError && (
              <p role="alert" className="text-xs font-medium text-danger">
                {studioAudioError}
              </p>
            )}

            {content.dialogue.situationUz && (
              <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-xs text-foreground/90">
                <span className="font-bold text-primary">{t('lessons.learn.situationLabel')} </span>
                <span>{content.dialogue.situationUz}</span>
              </div>
            )}

            <div className="space-y-2.5">
              {content.dialogue.lines.map((line, idx) => {
                const isPlaying = playingLineIdx === idx;
                const lineStart = dialogueLineSegments[idx]?.start ?? 0;
                return (
                  <div
                    key={idx}
                    ref={isPlaying ? activeLineRef : undefined}
                    onClick={() => {
                      if (content.dialogue?.audioUrl) {
                        handleSeekStudioToLine(idx);
                      }
                    }}
                    className={`group relative flex flex-col justify-between rounded-2xl border p-4 transition-all duration-300 ${
                      content.dialogue?.audioUrl ? 'cursor-pointer' : ''
                    } ${
                      isPlaying
                        ? 'border-primary bg-primary/10 shadow-md ring-2 ring-primary/40'
                        : 'border-border bg-card hover:border-primary/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center rounded-lg bg-secondary px-2.5 py-0.5 text-xs font-black text-foreground">
                            {line.speaker}
                          </span>
                          {line.speakerRoleUz && (
                            <span className="text-[11px] font-medium text-muted-foreground">
                              ({line.speakerRoleUz})
                            </span>
                          )}
                          {content.dialogue?.audioUrl && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSeekStudioToLine(idx);
                              }}
                              className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold transition-all ${
                                isPlaying
                                  ? 'bg-primary text-primary-foreground shadow-xs'
                                  : 'bg-muted/70 text-muted-foreground hover:bg-primary/20 hover:text-primary'
                              }`}
                              title="Audioni shu vaqtdan boshlash (Seek)"
                            >
                              ⏱ {formatAudioTime(lineStart)}
                            </button>
                          )}
                          {isPlaying && (
                            <span className="inline-flex animate-pulse items-center gap-1 text-[11px] font-semibold text-primary">
                              <Volume2 size={12} />
                              Ijroda...
                            </span>
                          )}
                        </div>

                        <div className="text-base font-bold text-foreground">
                          <FuriganaText text={line.japanese} />
                        </div>

                        {line.romaji && (
                          <div className="font-mono text-xs text-muted-foreground">
                            {line.romaji}
                          </div>
                        )}

                        <div className="pt-1 text-xs font-medium text-foreground/85">
                          {line.uzbek}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handlePlaySingleLine(idx, line.japanese)}
                          className={`flex min-h-11 min-w-11 items-center justify-center rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                            isPlaying
                              ? 'bg-primary text-primary-foreground shadow-xs'
                              : 'bg-surface-elevated text-muted-foreground hover:bg-primary/15 hover:text-primary'
                          }`}
                          title="Ushbu gapni tinglash"
                          aria-label={`Tinglash: ${line.speaker}`}
                        >
                          <Volume2 size={16} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setShadowingTarget({
                              id: `dialogue-line-${idx}`,
                              japanese: line.japanese,
                              romaji: line.romaji,
                              uzbek: line.uzbek,
                            })
                          }
                          className="flex min-h-11 min-w-11 items-center justify-center rounded-md bg-surface-elevated text-muted-foreground transition-colors hover:bg-primary/15 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                          title="Shadowing mashqi (talaffuzni qaytarish)"
                          aria-label={`Shadowing: ${line.speaker}`}
                        >
                          <Mic size={16} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

      {/* Cultural or Practical Note */}
      {content.culturalNotes && (
        <div className="flex items-start gap-3 rounded-lg border border-warning/25 bg-warning/10 p-4">
          <Info size={18} className="mt-0.5 shrink-0 text-warning" aria-hidden="true" />
          <div className="text-xs leading-relaxed text-foreground/90">
            <span className="font-bold text-warning">{t('lessons.learn.culturalNoteLabel')} </span>
            <FuriganaText text={content.culturalNotes} />
          </div>
        </div>
      )}

      {/* Shadowing Pronunciation Trainer Modal */}
      <ShadowingTrainerModal
        isOpen={!!shadowingTarget}
        onClose={() => setShadowingTarget(null)}
        target={shadowingTarget}
      />
    </div>
  );
};
