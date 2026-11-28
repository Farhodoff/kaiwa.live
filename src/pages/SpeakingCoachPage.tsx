import { SPEECH_SESSION_EXPIRED } from '../services/AzureSpeechService';
import AuthService from '../services/AuthService';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Mic,
  MicOff,
  ShieldAlert,
  X,
  ExternalLink,
  PhoneOff,
  Sparkles,
  Volume2,
  BookOpen,
  Plus,
} from 'lucide-react';
import { useStudyData } from '../context/StudyPlannerContext';
import { useTelegramWebApp } from '../hooks/useTelegramWebApp';
import { useSEO } from '../hooks/useSEO';
import SessionReportModal from '../components/speaking/SessionReportModal';
import {
  PERSONAS_BY_LANG,
  CoachPersona,
  CoachVocabularyItem,
} from '../components/speaking/speakingTypes';
import { ConversationScenario, ScenarioSessionResult } from '../components/speaking/scenarioTypes';
import { ScenarioService } from '../services/ScenarioService';
import { ScenarioReportModal } from '../components/speaking/ScenarioReportModal';
import { CoachTopBar } from '../components/speaking/CoachTopBar';
import { CoachSettingsModal } from '../components/speaking/CoachSettingsModal';
import { PitchAccentService, PitchAccentInfo } from '../services/PitchAccentService';
import { PitchAccentModal } from '../components/speaking/PitchAccentModal';
import { PitchAccentTrainer } from '../components/speaking/PitchAccentTrainer';
import { useSpeakingSessionOrchestrator } from '../hooks/useSpeakingSessionOrchestrator';
import { SpeakingScenarioBanner } from '../components/speaking/SpeakingScenarioBanner';
import { ProjectOrb, OrbState } from '../components/character/ProjectOrb';
import { useAudioLevel } from '../hooks/useAudioLevel';
import { SpeakingHistoryModal } from '../components/speaking/SpeakingHistoryModal';
import { SpeakingConversationHistoryService } from '../services/SpeakingConversationHistoryService';
import { getCoachInitialGreeting } from '../components/speaking/speakingConstants';
import { SessionAnalysisReport } from '../utils/ai';
import { toast } from '../hooks/use-toast';

export { getCoachInitialGreeting };

const SpeakingCoachPage: React.FC = () => {
  useSEO({
    title: 'AI Yapon Tili Muloqot Murabbiyi (Speaking Sensei)',
    description:
      "Yapon tilida erkin gapirishni o'rganing. Real vaqtda faqat ovozli jonli muloqot, xatolar tahlili va interaktiv transkripsiya.",
    canonical: '/speaking-coach',
    keywords:
      "yapon tili speaking, yaponcha so'zlashuv, AI yapon tili suhbatdosh, Yuki sensei, yaponcha talaffuz, JLPT kaiwa, yapon tili muloqot",
  });

  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const {
    user,
    subjects,
    addSubject,
    flashcards,
    updateFlashcard,
    addFlashcardsBatch,
    targetLevel,
    awardXP,
  } = useStudyData();
  const { isTwa, openLink, haptics } = useTelegramWebApp();

  // Clean up legacy flashcards
  const hasCleanedLegacyCardsRef = useRef(false);
  useEffect(() => {
    if (
      !hasCleanedLegacyCardsRef.current &&
      flashcards &&
      flashcards.length > 0 &&
      updateFlashcard
    ) {
      hasCleanedLegacyCardsRef.current = true;
      flashcards.forEach((card) => {
        if (card.back && card.back.includes('🎙️ Manba:')) {
          const cleanedBack = card.back.replace(/\n*🎙️\s*Manba:[^\n]*/gi, '').trim();
          updateFlashcard(card.id, { back: cleanedBack }).catch(() => {});
        }
      });
    }
  }, [flashcards, updateFlashcard]);

  const scenarioIdParam = searchParams.get('scenario');
  const language: 'en' | 'ja' = 'ja';

  const [activeScenario, setActiveScenario] = useState<ConversationScenario | null>(() => {
    if (!scenarioIdParam) return null;
    const normalizedParam = scenarioIdParam.trim().replace(/\s+/g, '_');
    const immediate = ScenarioService.getImmediateScenarios();
    return immediate.find((s) => s.id === scenarioIdParam || s.id === normalizedParam) || null;
  });

  const [persona] = useState<CoachPersona>('casual');
  const [targetJlptLevel, setTargetJlptLevel] = useState<'N5' | 'N4' | 'N3' | 'N2' | 'N1'>(() => {
    if (
      activeScenario?.difficulty &&
      ['N5', 'N4', 'N3', 'N2', 'N1'].includes(activeScenario.difficulty.toUpperCase())
    ) {
      return activeScenario.difficulty.toUpperCase() as any;
    }
    const raw = (targetLevel || '').toUpperCase();
    if (['N5', 'N4', 'N3', 'N2', 'N1'].includes(raw)) {
      return raw as any;
    }
    return 'N3';
  });

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const [historyCount, setHistoryCount] = useState<number>(
    () => SpeakingConversationHistoryService.getSessions().length,
  );

  // Modals state
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [isReportLoading, setIsReportLoading] = useState(false);
  const [reportData, setReportData] = useState<SessionAnalysisReport | null>(null);

  const [isScenarioReportOpen, setIsScenarioReportOpen] = useState(false);
  const [isScenarioEvalLoading, setIsScenarioEvalLoading] = useState(false);
  const [scenarioEvalResult, setScenarioEvalResult] = useState<ScenarioSessionResult | null>(null);

  const [inspectingPitch, setInspectingPitch] = useState<PitchAccentInfo | null>(null);
  const [isPitchTrainerOpen, setIsPitchTrainerOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const scenarioIntroSpokenRef = useRef<string | null>(null);

  const orchestrator = useSpeakingSessionOrchestrator({
    language,
    persona,
    targetJlptLevel,
    activeScenario,
    user,
    subjects,
    addSubject,
    flashcards,
    addFlashcardsBatch,
    onEvaluationStart: () => {
      if (activeScenarioRef.current) {
        setIsScenarioReportOpen(true);
        setIsScenarioEvalLoading(true);
      } else {
        setIsReportOpen(true);
        setIsReportLoading(true);
      }
    },
    onScenarioEvaluated: (result) => {
      setScenarioEvalResult(result);
      setIsScenarioReportOpen(true);
      setIsScenarioEvalLoading(false);
    },
    onSessionAnalyzed: (report) => {
      setReportData(report);
      setIsReportOpen(true);
      setIsReportLoading(false);
    },
  });

  const {
    isLiveSession,
    isSpeaking,
    isThinking,
    isListening,
    isMuted,
    setIsMuted,
    speechProvider,
    retrySpeechConnection,
    isPreparingAudio,
    audioError,
    replyError,
    retryCoachReply,
    retryCoachAudio,
    sessionSeconds,
    chatHistory,
    setChatHistory,
    accumulatedNewWords,
    currentTranscript,
    audioVolume,
    isSupported,
    error,
    setError,
    speechSpeed,
    setSpeechSpeed,
    voiceRecorder,
    startSession,
    endSession,
    toggleMic,
    speakText,
    stopSpeaking,
    formatTimer,
    handleAddVocabToFlashcards,
  } = orchestrator;

  // Track latest state for event callbacks and unmount
  const isLiveSessionRef = useRef(isLiveSession);
  const sessionSecondsRef = useRef(sessionSeconds);
  const chatHistoryRef = useRef(chatHistory);
  const accumulatedNewWordsRef = useRef(accumulatedNewWords);
  const activeScenarioRef = useRef(activeScenario);

  useEffect(() => {
    isLiveSessionRef.current = isLiveSession;
  }, [isLiveSession]);

  useEffect(() => {
    sessionSecondsRef.current = sessionSeconds;
  }, [sessionSeconds]);

  useEffect(() => {
    chatHistoryRef.current = chatHistory;
  }, [chatHistory]);

  useEffect(() => {
    accumulatedNewWordsRef.current = accumulatedNewWords;
  }, [accumulatedNewWords]);

  useEffect(() => {
    activeScenarioRef.current = activeScenario;
  }, [activeScenario]);

  // Save session to history helper
  const endSessionAndSave = useCallback(
    (reason: 'manual' | 'pagehide' | 'unmount') => {
      if (!isLiveSessionRef.current) return;
      isLiveSessionRef.current = false;

      const durSecs = sessionSecondsRef.current;
      const history = [...chatHistoryRef.current];
      const newWords = [...accumulatedNewWordsRef.current];
      const scenarioTitle = activeScenarioRef.current?.title_uz || 'Erkin suhbat';
      const scenarioId = activeScenarioRef.current?.id;

      // 1. Immediately shut off speech and cancel AI requests
      stopSpeaking();
      const skipEval = reason !== 'manual';

      // Immediately open report modal in loading state if manual end with speech
      if (!skipEval && history.some((m) => m.role === 'user')) {
        if (activeScenarioRef.current) {
          setIsScenarioReportOpen(true);
          setIsScenarioEvalLoading(true);
        } else {
          setIsReportOpen(true);
          setIsReportLoading(true);
        }
      }

      endSession({ skipEvaluation: skipEval }).catch(() => {});

      // 2. Save only if user spoke
      const saved = SpeakingConversationHistoryService.saveSession({
        durationSeconds: durSecs,
        scenarioTitle,
        scenarioId,
        messages: history.map((m) => ({
          role: m.role,
          content: m.content,
          timestamp: m.timestamp,
          corrected: m.corrected,
          explanation_uz: m.explanation_uz,
        })),
        newWords: newWords.map((w) => ({
          word: w.word,
          reading: w.reading,
          translation_uz: w.translation_uz,
        })),
      });

      if (saved) {
        setHistoryCount(SpeakingConversationHistoryService.getSessions().length);
        if (reason === 'manual') {
          toast({
            title: 'Suhbat yakunlandi va tarixga saqlandi',
            description: `${durSecs} soniya davom etdi. Tarix bo'limidan ko'rishingiz mumkin.`,
          });
        }
      }
    },
    [stopSpeaking, endSession],
  );

  const endSessionAndSaveRef = useRef(endSessionAndSave);
  endSessionAndSaveRef.current = endSessionAndSave;

  // Leaving the page ends a session. Switching tabs or opening browser tools does not.
  useEffect(() => {
    const handlePageHide = (e: Event) => {
      // Only end session if page is actually unloading or navigating away, not on transient mobile backgrounding
      const isPersisted = 'persisted' in e ? Boolean((e as PageTransitionEvent).persisted) : false;
      if (isLiveSessionRef.current && !isPersisted) {
        endSessionAndSaveRef.current('pagehide');
      }
    };

    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handlePageHide);

    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handlePageHide);
      if (isLiveSessionRef.current) {
        endSessionAndSaveRef.current('unmount');
      }
    };
  }, []);

  // Scenario loading and greeting
  useEffect(() => {
    if (scenarioIdParam) {
      const normalizedParam = scenarioIdParam.trim().replace(/\s+/g, '_');
      if (scenarioIntroSpokenRef.current === normalizedParam) return;
      scenarioIntroSpokenRef.current = normalizedParam;

      const immediateList = ScenarioService.getImmediateScenarios();
      const immediateFound = immediateList.find(
        (s) => s.id === scenarioIdParam || s.id === normalizedParam,
      );

      const applyScenario = (scenario: ConversationScenario) => {
        setActiveScenario((prev) => (prev?.id === scenario.id ? prev : scenario));
        if (
          scenario.difficulty &&
          ['N5', 'N4', 'N3', 'N2', 'N1'].includes(scenario.difficulty.toUpperCase())
        ) {
          setTargetJlptLevel(scenario.difficulty.toUpperCase() as any);
        }
      };

      if (immediateFound) {
        applyScenario(immediateFound);
      } else {
        ScenarioService.getScenarios()
          .then((scenarios) => {
            const found = scenarios.find(
              (s) => s.id === scenarioIdParam || s.id === normalizedParam,
            );
            if (found) applyScenario(found);
          })
          .catch(console.error);
      }
    } else {
      scenarioIntroSpokenRef.current = null;
      setActiveScenario(null);
    }
  }, [scenarioIdParam]);

  // Fullscreen support
  useEffect(() => {
    const handleFs = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handleFs);
    return () => document.removeEventListener('fullscreenchange', handleFs);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen?.().catch(() => setIsFullscreen((prev) => !prev));
    } else {
      document.exitFullscreen?.().catch(() => setIsFullscreen(false));
    }
  }, []);

  // Keyboard shortcut: Space toggles microphone or starts/stops
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      const isInput =
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          (activeEl as HTMLElement).isContentEditable);
      if (
        isInput ||
        activeEl?.tagName === 'BUTTON' ||
        document.querySelector('[role="dialog"]') ||
        e.repeat
      )
        return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (!isLiveSessionRef.current) {
          handleStartSession();
        } else {
          toggleMic();
        }
      } else if (e.code === 'Escape') {
        e.preventDefault();
        if (isLiveSessionRef.current) {
          endSessionAndSave('manual');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [toggleMic, endSessionAndSave]);

  // Auto-scroll chat
  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [chatHistory, currentTranscript, isThinking]);

  // Pitch Accent inspection
  const handleInspectPitch = useCallback((word: string, kanaHint?: string) => {
    const info = PitchAccentService.getPitchAccent(word, kanaHint);
    setInspectingPitch(info);
  }, []);

  const handleStartSession = () => {
    haptics.impact('medium');
    const topic = activeScenario?.title_uz || undefined;
    startSession(topic);
  };

  const handleStopSession = () => {
    haptics.impact('medium');
    endSessionAndSave('manual');
  };

  // State calculation for ProjectOrb
  const orbState: OrbState = isSpeaking ? 'speaking' : isListening ? 'listening' : 'idle';
  const audioLevel = useAudioLevel(audioVolume);

  const PERSONAS = PERSONAS_BY_LANG[language];
  const isMicPermissionError = !!error && /mikrofon/iu.test(error);

  return (
    <div
      ref={containerRef}
      translate="no"
      className={`notranslate pb-safe relative flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden bg-[#0a0b1f] text-slate-100 ${
        isFullscreen ? 'fixed inset-0 z-50 m-0 h-screen w-screen p-0' : ''
      }`}
      style={{
        backgroundImage:
          "linear-gradient(rgba(7, 12, 24, 0.44), rgba(7, 12, 24, 0.72)), url('/images/speaking-japan-night.png')",
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      {/* Background Ambient Tint */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/40 via-transparent to-slate-950/80" />
      <div className="pointer-events-none absolute left-0 top-0 -z-10 h-full w-full overflow-hidden">
        <div className="absolute -left-40 -top-40 h-[500px] w-[500px] animate-pulse rounded-full bg-primary/10 blur-[130px]" />
        <div
          className="absolute -bottom-40 -right-40 h-[500px] w-[500px] rounded-full bg-indigo-500/10 blur-[130px]"
          style={{ animationDelay: '2s' }}
        />
      </div>

      {/* Top Bar */}
      <CoachTopBar
        language={language}
        persona={persona}
        isLiveSession={isLiveSession}
        sessionSeconds={sessionSeconds}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenHistory={() => setIsHistoryOpen(true)}
        historyCount={historyCount}
        activeScenario={activeScenario}
        formatTimer={formatTimer}
      />

      <SpeakingScenarioBanner
        activeScenario={activeScenario}
        onExitScenario={() => {
          setActiveScenario(null);
          navigate('/speaking-coach?lang=ja', { replace: true });
        }}
      />

      {/* Browser Speech API Warning if unsupported */}
      {!isSupported && (
        <div
          role="alert"
          aria-live="polite"
          className="mx-3 mb-2 flex flex-col justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200 backdrop-blur-sm animate-in fade-in sm:flex-row sm:items-center md:mx-6"
        >
          <div className="flex items-start gap-2.5 sm:items-center">
            <span className="text-lg">🎙️</span>
            <div>
              <p className="font-semibold text-amber-300">
                Ovozli suhbat ushbu brauzerda cheklangan
              </p>
              <p className="text-[11px] text-amber-300/80">
                {isTwa
                  ? "Telegram ichki brauzerida Web Speech API cheklangan bo'lishi mumkin. Tashqi Chrome yoki Safari orqali to'liq foydalanishingiz mumkin."
                  : 'Eng yaxshi ovozli suhbat uchun Google Chrome yoki Microsoft Edge brauzeridan foydalaning.'}
              </p>
            </div>
          </div>
          {isTwa && (
            <button
              onClick={() => {
                haptics.impact('light');
                const targetUrl =
                  window.location.href.split('?')[0] || 'https://kaiwa.live/speaking';
                openLink(targetUrl);
              }}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 shadow transition-transform hover:bg-amber-400 active:scale-95"
            >
              <ExternalLink size={13} />
              <span>Brauzerda ochish</span>
            </button>
          )}
        </div>
      )}

      {/* Error alert */}
      {(error || audioError) && (
        <div
          role="alert"
          className="mx-3 mb-2 rounded-xl border border-rose-500/20 bg-rose-500/15 px-3 py-2 text-xs text-rose-300 backdrop-blur-sm animate-in fade-in md:mx-6"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldAlert size={16} className="shrink-0 text-rose-400" />
              <span className="font-medium">{error || audioError}</span>
            </div>
            <button
              onClick={() => setError(null)}
              className="flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg hover:bg-rose-500/20"
              aria-label="Xatolik xabarini yopish"
            >
              <X size={16} />
            </button>
          </div>
          {error === SPEECH_SESSION_EXPIRED && (
            <button
              type="button"
              onClick={() => void AuthService.signOut()}
              className="mt-2 min-h-10 rounded-lg bg-rose-600 px-3 font-semibold text-white"
            >
              Qayta kirish
            </button>
          )}
          {replyError && (
            <button
              type="button"
              onClick={retryCoachReply}
              className="mt-2 inline-flex min-h-10 items-center gap-2 rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white"
            >
              Javobni qayta olish
            </button>
          )}
          {audioError && (
            <button
              type="button"
              onClick={retryCoachAudio}
              className="mt-2 inline-flex min-h-10 items-center gap-2 rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white"
            >
              <Volume2 size={16} /> Ovozni qayta yoqish
            </button>
          )}
          {isMicPermissionError && (
            <div className="mt-1 space-y-1.5 border-t border-rose-500/20 pt-1.5 text-[11px] text-rose-300">
              <p>Brauzer sozlamalarida mikrofonga ruxsat bering va qayta bosing.</p>
              <button
                onClick={() => {
                  setError(null);
                  toggleMic();
                }}
                className="flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1 text-xs font-bold text-white shadow hover:bg-rose-500"
              >
                <Mic size={13} />
                <span>Mikrofonni qayta so‘rash</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* MAIN SINGLE VIEW CONTENT */}
      <main className="relative z-10 mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col overflow-hidden px-3 py-2 sm:px-6 lg:py-3 xl:max-w-5xl 2xl:max-w-6xl 3xl:max-w-7xl">
        {/* UPPER HERO: ProjectOrb (KaiwaOrbCharacter) */}
        <div
          className={`flex shrink-0 flex-col items-center justify-center transition-all duration-300 ${
            showTranscript ? 'py-1 sm:py-2' : 'flex-1 py-4 sm:py-8'
          }`}
        >
          {/* Accessible title (screen readers only) */}
          <h2 className="sr-only">
            Yuki Sensei · {activeScenario ? targetJlptLevel : 'Erkin muloqot'}
          </h2>
          <div className="rounded-full transition-transform duration-300">
            <ProjectOrb
              state={orbState}
              audioVolume={audioLevel}
              size={showTranscript ? 116 : 168}
              interactive={false}
              ariaLabel={
                !isLiveSession
                  ? 'Suhbat boshlanishini kutmoqda'
                  : isSpeaking
                    ? 'Murabbiy gapiryapti'
                    : isThinking
                      ? 'O‘ylayapman'
                      : 'Tinglayapman'
              }
            />
          </div>

          {/* Subtitle: faqat transkripsiya paneli yopiq bo'lganda markazda ko'rinadi */}
          {!showTranscript && (
            <>
              {isLiveSession && (currentTranscript || chatHistory.length > 0) && (
                <p
                  className="mt-4 max-w-xl whitespace-pre-wrap px-2 text-center text-sm leading-relaxed text-slate-100 animate-in fade-in"
                  aria-live="polite"
                  lang="ja"
                >
                  {currentTranscript || chatHistory[chatHistory.length - 1]?.content}
                </p>
              )}
              {speechProvider === 'browser' && (
                <div className="mt-3 max-w-md text-center text-xs text-slate-300">
                  <p className="flex items-center justify-center gap-1.5 text-slate-400">
                    <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-emerald-400/80" />
                    <span>Brauzer ovozli xizmati faol (gapirishingiz mumkin)</span>
                  </p>
                  <button
                    type="button"
                    disabled={!isLiveSession || isSpeaking || isThinking || isMuted}
                    onClick={retrySpeechConnection}
                    className="mt-1.5 text-[11px] text-slate-400 underline decoration-slate-600 underline-offset-4 hover:text-slate-200 disabled:opacity-40"
                  >
                    Bulutli ovoz xizmatini qayta ulash
                  </button>
                </div>
              )}
            </>
          )}

          {/* Toggle Transcript button */}
          <button
            type="button"
            onClick={() => setShowTranscript((visible) => !visible)}
            aria-expanded={showTranscript}
            className="relative z-10 mt-3 min-h-8 shrink-0 self-center rounded-full border border-white/10 bg-white/5 px-4 text-xs font-medium text-slate-300 backdrop-blur-sm transition-colors hover:bg-white/10 hover:text-white active:scale-95"
          >
            {showTranscript ? 'Suhbat matnini yashirish' : 'Suhbat matnini ko‘rsatish'}
          </button>
        </div>

        {/* Suhbat matnlari ro'yxati: ekranga sig'adigan o'ziga xos scroll oynasi */}
        {showTranscript && (
          <div
            ref={chatContainerRef}
            role="log"
            aria-label="Suhbat transkripsiyasi"
            aria-live="polite"
            className="mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col space-y-3 overflow-y-auto scroll-smooth px-2 pb-4 pt-1 duration-200 animate-in fade-in sm:px-4"
          >
            {chatHistory.length === 0 && !currentTranscript && (
              <div className="flex flex-col items-center justify-center py-6 text-center text-slate-400">
                <Sparkles size={24} className="mb-2 text-rose-400/80" />
                <p className="text-xs font-medium text-slate-200 sm:text-sm">
                  Suhbat transkripsiyasi shu yerda chiqadi
                </p>
                <p className="mt-1 max-w-xs text-[11px] text-slate-400">
                  Suhbatni boshlang va yapon tilida erkin so‘zlang. Xatolaringiz shu yerda yashil
                  rangda to‘g‘rilanadi.
                </p>
              </div>
            )}

            {chatHistory.map((msg, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'} animate-in fade-in slide-in-from-bottom-1`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl p-3 text-xs shadow-md transition-all sm:max-w-[75%] sm:text-sm ${
                    msg.role === 'user'
                      ? 'rounded-tr-xs border border-primary/40 bg-primary/25 text-white shadow-primary/10'
                      : 'rounded-tl-xs border border-white/10 bg-slate-900/80 text-slate-100 backdrop-blur-sm'
                  }`}
                >
                  {/* Bubble Header */}
                  <div className="mb-1 flex items-center justify-between gap-2 text-[10px] opacity-75">
                    <span className="font-semibold">
                      {msg.role === 'user' ? 'Siz' : PERSONAS[persona].name}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span>{msg.timestamp}</span>
                      {msg.role === 'assistant' && (
                        <button
                          type="button"
                          onClick={() => speakText(msg.ttsText || msg.content)}
                          className="p-0.5 transition hover:text-primary"
                          title="Qayta tinglash"
                        >
                          <Volume2 size={12} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Japanese Content */}
                  <p className="whitespace-pre-wrap font-medium leading-relaxed">{msg.content}</p>

                  {/* Romaji for Assistant if available */}
                  {msg.role === 'assistant' && msg.romaji && (
                    <p className="mt-1 font-mono text-[10px] italic text-slate-400">{msg.romaji}</p>
                  )}

                  {/* XATONI TUZATISH (Foydalanuvchi gapi tagida yashil rangda va 1 qator o'zbekcha izoh) */}
                  {msg.role === 'user' && msg.corrected && (
                    <div className="mt-2 space-y-0.5 border-t border-white/10 pt-2 text-[11px]">
                      <div className="flex items-start gap-1 font-semibold text-emerald-400">
                        <span>✓</span>
                        <span>{msg.corrected}</span>
                      </div>
                      {msg.explanation_uz && (
                        <div className="pl-3 text-[10px] italic text-slate-300">
                          {msg.explanation_uz}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {/* Live recognized transcript while speaking */}
            {currentTranscript && (
              <div className="flex justify-end animate-in fade-in">
                <div className="rounded-tr-xs flex max-w-[85%] items-center gap-2 rounded-2xl border border-primary/50 bg-primary/20 p-3 text-xs italic text-white sm:text-sm">
                  <Mic size={14} className="shrink-0 animate-pulse text-primary" />
                  <span>{currentTranscript}</span>
                </div>
              </div>
            )}

            {/* YANGI SO'ZLAR RO'YXATI (Transkripsiya pastida) */}
            {accumulatedNewWords.length > 0 && (
              <div className="mt-2 rounded-2xl border border-white/10 bg-slate-950/40 p-3 backdrop-blur-md">
                <div className="mb-2 flex items-center justify-between text-xs font-bold text-rose-300">
                  <div className="flex items-center gap-1.5">
                    <BookOpen size={13} />
                    <span>Yangi so&apos;zlar ({accumulatedNewWords.length})</span>
                  </div>
                  <span className="text-[10px] font-normal text-slate-400">
                    Suhbat davomida to‘plangan
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {accumulatedNewWords.map((wordItem, idx) => (
                    <div
                      key={idx}
                      className="inline-flex items-baseline gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => handleInspectPitch(wordItem.word, wordItem.reading)}
                        className="text-left font-bold text-white underline decoration-white/30 decoration-dotted transition hover:text-rose-400"
                        title="Pitch accentni ko‘rish"
                      >
                        {wordItem.word}
                      </button>
                      {wordItem.reading && (
                        <span className="text-[10px] text-rose-300">({wordItem.reading})</span>
                      )}
                      <span className="text-slate-400">—</span>
                      <span className="text-[11px] text-slate-300">{wordItem.translation_uz}</span>
                      <button
                        type="button"
                        onClick={() =>
                          handleAddVocabToFlashcards({
                            word: wordItem.word,
                            reading: wordItem.reading,
                            meaning: wordItem.translation_uz,
                          } as CoachVocabularyItem)
                        }
                        className="ml-1 text-slate-400 transition hover:text-emerald-400"
                        title="Lug‘at kartalariga qo‘shish"
                      >
                        <Plus size={11} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* DOCKED BOTTOM CONTROL BAR */}
      <footer className="relative z-20 shrink-0 border-t border-white/10 bg-slate-950/80 px-4 py-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] backdrop-blur-xl sm:px-8">
        <div className="mx-auto flex max-w-md items-center justify-between gap-4">
          {!isLiveSession ? (
            <div className="flex w-full items-center justify-center">
              <button
                type="button"
                onClick={handleStartSession}
                aria-label="Suhbatni boshlash"
                className="inline-flex size-14 items-center justify-center rounded-full border border-primary/50 bg-gradient-to-r from-rose-600 to-indigo-600 text-white shadow-xl shadow-rose-600/25 transition-transform hover:scale-105 active:scale-95"
              >
                <Mic size={26} aria-hidden="true" />
              </button>
            </div>
          ) : (
            <>
              {/* Left: Microphone Mute/Unmute */}
              <div className="flex flex-col items-center gap-1">
                <button
                  type="button"
                  onClick={() => setIsMuted(!isMuted)}
                  aria-label={isMuted ? 'Mikrofonni yoqish' : 'Mikrofonni pauza qilish'}
                  aria-pressed={isMuted}
                  className={`inline-flex size-14 items-center justify-center rounded-full border text-white shadow-lg transition-transform hover:scale-105 active:scale-95 ${
                    isMuted
                      ? 'border-amber-500/40 bg-slate-900/90 text-amber-300 hover:bg-slate-800'
                      : 'border-primary/50 bg-gradient-to-r from-rose-600 to-indigo-600 text-white shadow-rose-600/25'
                  }`}
                  title={isMuted ? 'Mikrofonni yoqish' : 'Mikrofonni o‘chirish (pauza)'}
                >
                  {isMuted ? (
                    <MicOff size={26} aria-hidden="true" />
                  ) : (
                    <Mic size={26} aria-hidden="true" />
                  )}
                </button>
                <span className="text-[10px] font-medium text-slate-400">
                  {isMuted ? "Ovoz o'chiq" : 'Mikrofon'}
                </span>
              </div>

              {/* Center: Live Call Status & Timer */}
              <div className="flex flex-1 flex-col items-center justify-center px-2 text-center">
                <div role="status" aria-live="polite" className="text-xs font-semibold">
                  {error === SPEECH_SESSION_EXPIRED ? (
                    <span className="text-rose-400">Mikrofon to‘xtatildi</span>
                  ) : isMuted ? (
                    <span className="text-amber-400">Mikrofon pauzada</span>
                  ) : isSpeaking && !isPreparingAudio ? (
                    <span className="text-indigo-300">Murabbiy gapiryapti</span>
                  ) : isThinking || isPreparingAudio ? (
                    <span className="text-purple-300">
                      {isPreparingAudio ? 'Ovoz tayyorlanmoqda...' : 'Javob tayyorlanmoqda...'}
                    </span>
                  ) : isListening ? (
                    <span className="text-emerald-400">Tinglayapman...</span>
                  ) : (
                    <span className="text-slate-400">Mikrofonga ulanmoqda...</span>
                  )}
                </div>
                <span className="mt-0.5 font-mono text-[11px] text-slate-400">
                  {formatTimer(sessionSeconds)}
                </span>
              </div>

              {/* Right: End Call Button (Red phone off button) */}
              <div className="flex flex-col items-center gap-1">
                <button
                  type="button"
                  onClick={handleStopSession}
                  aria-label="Suhbatni yakunlash"
                  title="Suhbatni yakunlash va saqlash"
                  className="inline-flex size-14 items-center justify-center rounded-full border border-rose-500/60 bg-rose-600 text-white shadow-xl shadow-rose-600/35 transition-transform hover:scale-105 hover:bg-rose-500 active:scale-95"
                >
                  <PhoneOff size={24} className="text-white" aria-hidden="true" />
                </button>
                <span className="text-[10px] font-medium text-rose-300">Yakunlash</span>
              </div>
            </>
          )}
        </div>
      </footer>

      {/* MODALS */}
      <SpeakingHistoryModal
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        onSpeakText={speakText}
      />

      <CoachSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        targetLevel={targetJlptLevel}
        onTargetLevelChange={(level) => setTargetJlptLevel(level as typeof targetJlptLevel)}
        speechSpeed={speechSpeed}
        onSpeechSpeedChange={setSpeechSpeed}
        onOpenPitchTrainer={() => setIsPitchTrainerOpen(true)}
        onToggleFullscreen={toggleFullscreen}
      />

      <SessionReportModal
        isOpen={isReportOpen}
        onClose={() => {
          setIsReportOpen(false);
          setChatHistory([]);
        }}
        report={reportData}
        isLoading={isReportLoading}
        personaTitle={PERSONAS[persona].name}
      />

      <ScenarioReportModal
        isOpen={isScenarioReportOpen}
        onClose={() => {
          setIsScenarioReportOpen(false);
          setChatHistory([]);
        }}
        result={scenarioEvalResult}
        isLoading={isScenarioEvalLoading}
        recordedUrl={voiceRecorder.recordedUrl}
        durationSeconds={voiceRecorder.durationSeconds}
        isPlayingRecorded={voiceRecorder.isPlaying}
        audioProgressRecorded={voiceRecorder.audioProgress}
        onPlayRecorded={voiceRecorder.playRecorded}
        onPauseRecorded={voiceRecorder.pauseRecorded}
        onRetry={() => handleStartSession()}
      />

      <PitchAccentModal
        isOpen={!!inspectingPitch}
        onClose={() => setInspectingPitch(null)}
        accentInfo={inspectingPitch}
      />

      <PitchAccentTrainer
        isOpen={isPitchTrainerOpen}
        onClose={() => setIsPitchTrainerOpen(false)}
        onAwardXP={awardXP}
      />
    </div>
  );
};

export default SpeakingCoachPage;
