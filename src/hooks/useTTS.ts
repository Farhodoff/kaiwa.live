import { useRef, useCallback, useEffect, useState } from 'react';
import { trackTTSTelemetry } from '../lib/errorTracking';
import { cleanJapaneseTTS } from '../utils/ai';
import { supabase, supabaseAnonKey } from '../lib/supabase';
import { safeLocalStorage } from '../utils/storage/safeLocalStorage';
import {
  resolveSafeApiBearerToken,
  shouldRetryWithAnonKey,
  purgeOversizedCookies,
} from '../utils/authTokenSafety';

// Cached access token to avoid calling getSession() repeatedly on every sentence chunk
let cachedAuthToken: string | null = null;
let lastTokenFetchTime = 0;

async function getAuthToken(): Promise<string> {
  const now = Date.now();
  if (cachedAuthToken && now - lastTokenFetchTime < 60000) {
    return cachedAuthToken;
  }
  try {
    if (typeof supabase?.auth?.getSession === 'function') {
      const { data } = await supabase.auth.getSession();
      if (data?.session?.access_token) {
        cachedAuthToken = data.session.access_token;
        lastTokenFetchTime = now;
        return cachedAuthToken;
      }
    }
  } catch {}
  return supabaseAnonKey;
}

// High-speed In-Memory Audio Cache for 0ms TTS playback on repeated or prefetched text
const TTS_AUDIO_CACHE = new Map<string, Blob>();
const IN_FLIGHT_REQUESTS = new Map<string, Promise<Blob | null>>();
const MAX_TTS_CACHE_ENTRIES = 80;

export function clearTTSAudioCache(): void {
  TTS_AUDIO_CACHE.clear();
  IN_FLIGHT_REQUESTS.clear();
}

interface UseTTSOptions {
  useAzure?: boolean;
  language: 'en' | 'ja';
  isLiveSessionRef?: React.MutableRefObject<boolean>;
  isProcessingRef?: React.MutableRefObject<boolean>;
  onSpeakStart: () => void;
  onSpeakEnd: () => void;
  onSpeakError?: (message: string) => void;
  onAudioPreparing?: (isPreparing: boolean) => void;
}

export interface UseTTSReturn {
  speakText: (text: string) => Promise<void>;
  stopSpeaking: () => void;
  audioPlayerRef: React.MutableRefObject<HTMLAudioElement | null>;
  synthRef: React.MutableRefObject<SpeechSynthesis | null>;
  unlockAudio: () => void;
  enqueueStreamSentence: (sentence: string) => void;
  endStreamPlayback: () => void;
  isPreparingAudio: boolean;
  speechSpeed: number;
  setSpeechSpeed: (speed: number) => void;
  ttsAudioVolume: number;
}

/**
 * Splits text into natural, cohesive speech chunks.
 * To eliminate artificial silence gaps and encoder padding between multiple clips,
 * it avoids fragmenting at every punctuation mark.
 * Instead:
 * - If text is under maxChunkLen (185 chars), it remains a single cohesive audio chunk.
 * - If text exceeds maxChunkLen, it splits into at most 2 chunks: (a) the first short sentence for instant playback,
 *   and (b) the remaining text as a single cohesive block.
 */
export function splitIntoTTSChunks(text: string, maxChunkLen: number = 185): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  // If text is already within maxChunkLen, return as 1 whole chunk for seamless audio
  if (trimmed.length <= maxChunkLen) {
    return [trimmed];
  }

  // Find the first natural sentence boundary for instant low-latency playback
  const firstSentenceMatch = trimmed.match(/^([^。！？.!?\n]+[。！？.!?\n]+)/);

  if (
    firstSentenceMatch &&
    firstSentenceMatch[1].length < trimmed.length &&
    firstSentenceMatch[1].length <= maxChunkLen
  ) {
    const firstSentence = firstSentenceMatch[1].trim();
    const remainder = trimmed.slice(firstSentenceMatch[0].length).trim();

    if (firstSentence.length > 0 && remainder.length > 0) {
      if (remainder.length <= maxChunkLen) {
        // Exactly 2 chunks: first sentence + entire remaining text as one piece!
        return [firstSentence, remainder];
      }

      // If remainder is still long (> maxChunkLen), split remainder into large blocks
      const remainingChunks: string[] = [];
      let current = remainder;
      while (current.length > 0) {
        if (current.length <= maxChunkLen) {
          remainingChunks.push(current.trim());
          break;
        }
        // Try finding a sentence break near maxChunkLen
        const subSlice = current.slice(0, maxChunkLen);
        const lastPunct = Math.max(
          subSlice.lastIndexOf('。'),
          subSlice.lastIndexOf('！'),
          subSlice.lastIndexOf('？'),
          subSlice.lastIndexOf('.'),
          subSlice.lastIndexOf('!'),
          subSlice.lastIndexOf('?'),
          subSlice.lastIndexOf('\n'),
        );

        if (lastPunct > 0) {
          remainingChunks.push(current.slice(0, lastPunct + 1).trim());
          current = current.slice(lastPunct + 1).trim();
        } else {
          const lastComma = Math.max(
            subSlice.lastIndexOf('、'),
            subSlice.lastIndexOf(','),
            subSlice.lastIndexOf(' '),
          );
          if (lastComma > 0) {
            remainingChunks.push(current.slice(0, lastComma + 1).trim());
            current = current.slice(lastComma + 1).trim();
          } else {
            remainingChunks.push(current.slice(0, maxChunkLen).trim());
            current = current.slice(maxChunkLen).trim();
          }
        }
      }

      return [firstSentence, ...remainingChunks.filter((c) => c.length > 0)];
    }
  }

  // Fallback for long text without clean first sentence: split on sentence/comma boundaries up to maxChunkLen
  const chunks: string[] = [];
  let current = trimmed;
  while (current.length > 0) {
    if (current.length <= maxChunkLen) {
      chunks.push(current.trim());
      break;
    }
    const subSlice = current.slice(0, maxChunkLen);
    const lastPunct = Math.max(
      subSlice.lastIndexOf('。'),
      subSlice.lastIndexOf('！'),
      subSlice.lastIndexOf('？'),
      subSlice.lastIndexOf('.'),
      subSlice.lastIndexOf('!'),
      subSlice.lastIndexOf('?'),
      subSlice.lastIndexOf('\n'),
    );
    if (lastPunct > 0) {
      chunks.push(current.slice(0, lastPunct + 1).trim());
      current = current.slice(lastPunct + 1).trim();
    } else {
      const lastComma = Math.max(
        subSlice.lastIndexOf('、'),
        subSlice.lastIndexOf(','),
        subSlice.lastIndexOf(' '),
      );
      if (lastComma > 0) {
        chunks.push(current.slice(0, lastComma + 1).trim());
        current = current.slice(lastComma + 1).trim();
      } else {
        chunks.push(current.slice(0, maxChunkLen).trim());
        current = current.slice(maxChunkLen).trim();
      }
    }
  }

  return chunks.filter((c) => c.length > 0);
}

/**
 * Searches available SpeechSynthesis voices for a high-quality native voice.
 * Returns null if no voice is available for the given language.
 */
export function selectBestVoice(
  voices: SpeechSynthesisVoice[],
  isJa: boolean,
): SpeechSynthesisVoice | null {
  if (!voices || voices.length === 0) return null;
  const langPrefix = isJa ? 'ja' : 'en';

  const matchingVoices = voices.filter(
    (v) =>
      v.lang.toLowerCase().startsWith(langPrefix) ||
      v.lang.toLowerCase().replace('_', '-').startsWith(langPrefix),
  );

  if (matchingVoices.length === 0) {
    return null;
  }

  if (isJa) {
    const naturalJa = matchingVoices.find((v) => {
      const name = v.name.toLowerCase();
      return (
        name.includes('google') ||
        name.includes('natural') ||
        name.includes('neural') ||
        name.includes('kyoko') ||
        name.includes('otoya') ||
        name.includes('haruka') ||
        name.includes('nanami') ||
        name.includes('mei')
      );
    });
    return naturalJa || matchingVoices[0];
  } else {
    const naturalEn = matchingVoices.find((v) => {
      const name = v.name.toLowerCase();
      return (
        name.includes('google') ||
        name.includes('natural') ||
        name.includes('neural') ||
        name.includes('samantha') ||
        name.includes('daniel') ||
        name.includes('karen') ||
        name.includes('jenny') ||
        name.includes('guy')
      );
    });
    return naturalEn || matchingVoices[0];
  }
}

export const TTS_CACHE_NAME = 'tts-audio-v2-azure';
export const MAX_TTS_DISK_ENTRIES = 120;

export async function prunePersistentAudioCache(
  maxEntries: number = MAX_TTS_DISK_ENTRIES,
): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    const cache = await caches.open(TTS_CACHE_NAME);
    const requests = await cache.keys();
    if (requests.length > maxEntries) {
      const excessCount = requests.length - maxEntries;
      const toDelete = requests.slice(0, excessCount);
      await Promise.all(toDelete.map((req) => cache.delete(req)));
    }
  } catch {}
}

export async function clearPersistentAudioCache(): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    await caches.delete(TTS_CACHE_NAME);
  } catch {}
}

async function getPersistentAudioBlob(cacheKey: string): Promise<Blob | null> {
  if (typeof window === 'undefined' || !('caches' in window)) return null;
  try {
    const cache = await caches.open(TTS_CACHE_NAME);
    const match = await cache.match(`https://tts.local/${encodeURIComponent(cacheKey)}`);
    if (match) {
      return await match.blob();
    }
  } catch {}
  return null;
}

async function setPersistentAudioBlob(cacheKey: string, blob: Blob): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    const cache = await caches.open(TTS_CACHE_NAME);
    const res = new Response(blob, {
      headers: { 'Content-Type': 'audio/mpeg' },
    });
    await cache.put(`https://tts.local/${encodeURIComponent(cacheKey)}`, res);

    // Evict oldest entries if cache exceeds disk threshold
    const requests = await cache.keys();
    if (requests.length > MAX_TTS_DISK_ENTRIES) {
      const excessCount = requests.length - MAX_TTS_DISK_ENTRIES;
      const toDelete = requests.slice(0, excessCount);
      await Promise.all(toDelete.map((req) => cache.delete(req)));
    }
  } catch {}
}

/**
 * Fetches Azure Neural TTS audio (with server-side fallback) from the serverless /api/tts endpoint
 * with in-memory (0ms) and CacheStorage persistence
 */
export async function fetchTTSAudioBlob(text: string, lang: 'ja' | 'en'): Promise<Blob | null> {
  const cleanKey = `${lang}:${(text || '').trim()}`;
  if (TTS_AUDIO_CACHE.has(cleanKey)) {
    return TTS_AUDIO_CACHE.get(cleanKey)!;
  }

  // Fast-path: Check browser persistent CacheStorage
  const diskBlob = await getPersistentAudioBlob(cleanKey);
  if (diskBlob && diskBlob.size > 0) {
    TTS_AUDIO_CACHE.set(cleanKey, diskBlob);
    return diskBlob;
  }

  if (IN_FLIGHT_REQUESTS.has(cleanKey)) {
    return IN_FLIGHT_REQUESTS.get(cleanKey)!;
  }

  const fetchPromise = (async (): Promise<Blob | null> => {
    try {
      const rawToken = await getAuthToken();
      const { token, isUserToken } = resolveSafeApiBearerToken(rawToken, supabaseAnonKey);

      const postTts = (bearer: string) =>
        fetch('/api/tts', {
          method: 'POST',
          credentials: 'omit',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${bearer}`,
          },
          body: JSON.stringify({
            text,
            lang,
          }),
          signal:
            typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal
              ? AbortSignal.timeout(8000)
              : undefined,
        });

      let response = await postTts(token);
      if (!response.ok && shouldRetryWithAnonKey(response.status)) {
        if (response.status === 431 || response.status === 494) {
          purgeOversizedCookies();
        }
        if (isUserToken || token !== supabaseAnonKey) {
          if (response.status === 401) cachedAuthToken = null;
          response = await postTts(supabaseAnonKey);
        }
      }

      if (!response.ok) {
        console.warn('[useTTS] /api/tts HTTP error:', response.status);
        return null;
      }

      const contentType = response.headers.get('content-type') || '';
      if (
        !contentType.includes('audio') &&
        !contentType.includes('mpeg') &&
        !contentType.includes('octet-stream')
      ) {
        console.warn('[useTTS] /api/tts invalid content-type:', contentType);
        return null;
      }

      const blob = await response.blob();
      if (!blob || blob.size === 0) return null;

      // Cache the audio blob in memory
      if (TTS_AUDIO_CACHE.size >= MAX_TTS_CACHE_ENTRIES) {
        const oldestKey = TTS_AUDIO_CACHE.keys().next().value;
        if (oldestKey) TTS_AUDIO_CACHE.delete(oldestKey);
      }
      TTS_AUDIO_CACHE.set(cleanKey, blob);

      // Persist to native CacheStorage asynchronously
      setPersistentAudioBlob(cleanKey, blob).catch(() => {});

      return blob;
    } catch (err) {
      console.warn('[useTTS] fetchTTSAudioBlob error:', err);
      return null;
    } finally {
      IN_FLIGHT_REQUESTS.delete(cleanKey);
    }
  })();

  IN_FLIGHT_REQUESTS.set(cleanKey, fetchPromise);
  return fetchPromise;
}

export const useTTS = ({
  language,
  useAzure = true,
  onSpeakStart,
  onSpeakEnd,
  onSpeakError,
  onAudioPreparing,
}: UseTTSOptions): UseTTSReturn => {
  const onSpeakErrorRef = useRef(onSpeakError);
  onSpeakErrorRef.current = onSpeakError;
  const playbackErrorRef = useRef(false);
  const reportAudioFailure = useCallback(() => {
    if (playbackErrorRef.current) return;
    playbackErrorRef.current = true;
    onSpeakErrorRef.current?.(
      'Murabbiy ovozini ijro qilib bo‘lmadi. Qurilma ovozini tekshiring va ovozni qayta yoqing.',
    );
  }, []);
  const onSpeakStartRef = useRef(onSpeakStart);
  useEffect(() => {
    onSpeakStartRef.current = onSpeakStart;
  }, [onSpeakStart]);

  const onSpeakEndRef = useRef(onSpeakEnd);
  useEffect(() => {
    onSpeakEndRef.current = onSpeakEnd;
  }, [onSpeakEnd]);

  const onAudioPreparingRef = useRef(onAudioPreparing);
  useEffect(() => {
    onAudioPreparingRef.current = onAudioPreparing;
  }, [onAudioPreparing]);

  const [isPreparingAudio, setIsPreparingAudio] = useState(false);
  const [ttsAudioVolume, setTtsAudioVolume] = useState<number>(0);
  const volumeAnimIdRef = useRef<number | null>(null);

  const startVolumeSimulation = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (volumeAnimIdRef.current) cancelAnimationFrame(volumeAnimIdRef.current);
    const start = performance.now();
    const tick = () => {
      const elapsed = (performance.now() - start) / 1000;
      // Multi-harmonic modulation simulating Japanese mora rhythm (~4.5 mora/sec)
      const primaryMora = Math.sin(elapsed * 9);
      const secondaryStress = Math.sin(elapsed * 3.5);
      const microJitter = (Math.random() - 0.5) * 0.15;
      const combined = 0.55 + 0.3 * primaryMora + 0.15 * secondaryStress + microJitter;
      const volumeNormalized = Math.max(15, Math.min(95, Math.round(combined * 75)));
      setTtsAudioVolume(volumeNormalized);
      volumeAnimIdRef.current = requestAnimationFrame(tick);
    };
    volumeAnimIdRef.current = requestAnimationFrame(tick);
  }, []);

  const stopVolumeSimulation = useCallback(() => {
    if (volumeAnimIdRef.current) {
      cancelAnimationFrame(volumeAnimIdRef.current);
      volumeAnimIdRef.current = null;
    }
    setTtsAudioVolume(0);
  }, []);

  useEffect(() => {
    return () => {
      if (volumeAnimIdRef.current) cancelAnimationFrame(volumeAnimIdRef.current);
    };
  }, []);
  const [speechSpeed, setSpeechSpeedState] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const saved = safeLocalStorage.getItem('speaking_coach_speech_speed');
      if (saved) {
        const parsed = parseFloat(saved);
        if (!isNaN(parsed) && parsed >= 0.5 && parsed <= 2.0) return parsed;
      }
    }
    return 1.0;
  });

  const speechSpeedRef = useRef<number>(speechSpeed);
  useEffect(() => {
    speechSpeedRef.current = speechSpeed;
  }, [speechSpeed]);

  const setSpeechSpeed = useCallback((speed: number) => {
    const validSpeed = Math.min(2.0, Math.max(0.5, speed));
    setSpeechSpeedState(validSpeed);
    speechSpeedRef.current = validSpeed;
    if (typeof window !== 'undefined') {
      safeLocalStorage.setItem('speaking_coach_speech_speed', validSpeed.toString());
    }
    if (audioPlayerRef.current) {
      audioPlayerRef.current.playbackRate = validSpeed;
    }
  }, []);

  const synthRef = useRef<SpeechSynthesis | null>(
    typeof window !== 'undefined' && window.speechSynthesis ? window.speechSynthesis : null,
  );
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const currentObjectUrlRef = useRef<string | null>(null);
  const ttsSafetyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const watchdogIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const activeUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const isCancelledRef = useRef<boolean>(false);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);

  // Generation counter to prevent concurrent / overlapping playback race conditions (Echo & Volume Blasts)
  const activePlaybackIdRef = useRef<number>(0);
  const activeWebAudioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const activeBlobResolverRef = useRef<(() => void) | null>(null);

  // Pipelined Streaming Queue State
  const streamQueueRef = useRef<string[]>([]);
  const isStreamingPlaybackActiveRef = useRef<boolean>(false);
  const isStreamCompletedRef = useRef<boolean>(false);

  const languageRef = useRef(language);
  languageRef.current = language;

  useEffect(() => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;
    const synth = window.speechSynthesis;

    const updateVoices = () => {
      try {
        const available = synth.getVoices();
        if (available && available.length > 0) {
          voicesRef.current = available;
        }
      } catch (e) {
        console.debug('Failed to get voices:', e);
      }
    };

    updateVoices();
    synth.addEventListener('voiceschanged', updateVoices);

    return () => {
      synth.removeEventListener('voiceschanged', updateVoices);
    };
  }, []);

  const sharedAudioCtxRef = useRef<AudioContext | null>(null);

  // Auto-resume AudioContext and SpeechSynthesis when returning to foreground on mobile
  useEffect(() => {
    if (typeof document === 'undefined') return;

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        if (
          sharedAudioCtxRef.current &&
          String(sharedAudioCtxRef.current.state) !== 'running' &&
          sharedAudioCtxRef.current.state !== 'closed'
        ) {
          sharedAudioCtxRef.current.resume().catch(() => {});
        }
        if (typeof window !== 'undefined' && window.speechSynthesis?.paused) {
          try {
            window.speechSynthesis.resume();
          } catch {}
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const unlockAudio = useCallback(() => {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      try {
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
      } catch (e) {
        console.debug('Unlock audio synth failed:', e);
      }
    }

    try {
      if (typeof window !== 'undefined') {
        // Unlock persistent AudioContext
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
          if (!sharedAudioCtxRef.current || sharedAudioCtxRef.current.state === 'closed') {
            sharedAudioCtxRef.current = new AudioCtx();
          }
          const ctx = sharedAudioCtxRef.current;
          if (String(ctx.state) !== 'running') {
            ctx.resume().catch(() => {});
          }
          // Prime Safari audio pipeline with a 1-sample silent buffer during user gesture
          try {
            const silentBuf = ctx.createBuffer(1, 1, 22050);
            const source = ctx.createBufferSource();
            source.buffer = silentBuf;
            source.connect(ctx.destination);
            source.start(0);
          } catch {}
        }

        // Pre-activate audioPlayerRef singleton under active user gesture only if not actively playing
        if (!audioPlayerRef.current) {
          audioPlayerRef.current = new Audio();
        }
        const audio = audioPlayerRef.current;
        // Re-prime on every explicit retry: a failed blob URL remains in src,
        // but iOS still needs play() inside this new user gesture.
        if (audio.paused) {
          audio.src =
            'data:audio/wav;base64,UklGRsQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YaAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
          audio.volume = 0.01;
          const primingSource = audio.src;
          audio
            .play()
            .then(() => {
              // A late unlock promise must never pause a real greeting loaded meanwhile.
              if (audio.src !== primingSource) return;
              audio.pause();
              audio.currentTime = 0;
              audio.volume = 1.0;
            })
            .catch(() => {});
        }
      }
    } catch (e) {
      console.debug('Unlock audio element failed:', e);
    }
  }, []);

  const stopSpeaking = useCallback(() => {
    // Invalidate active playback generation immediately to cancel any in-flight async tasks
    activePlaybackIdRef.current += 1;
    isCancelledRef.current = true;
    streamQueueRef.current = [];
    isStreamingPlaybackActiveRef.current = false;
    isStreamCompletedRef.current = true;

    if (watchdogIntervalRef.current) {
      clearInterval(watchdogIntervalRef.current);
      watchdogIntervalRef.current = null;
    }

    if (synthRef.current) {
      try {
        if (synthRef.current.speaking || synthRef.current.pending) {
          synthRef.current.cancel();
        }
      } catch (e) {
        console.debug('Synth cancel failed:', e);
      }
    }
    activeUtteranceRef.current = null;
    if (typeof window !== 'undefined') {
      (window as any).__speakingUtterance = null;
    }

    // Stop active Web Audio source immediately to prevent phantom echo
    if (activeWebAudioSourceRef.current) {
      try {
        activeWebAudioSourceRef.current.stop();
        activeWebAudioSourceRef.current.disconnect();
      } catch {}
      activeWebAudioSourceRef.current = null;
    }

    // Unblock any pending playAudioBlob promise immediately
    if (activeBlobResolverRef.current) {
      try {
        activeBlobResolverRef.current();
      } catch {}
      activeBlobResolverRef.current = null;
    }

    if (audioPlayerRef.current) {
      audioPlayerRef.current.onended = null;
      audioPlayerRef.current.onerror = null;
      try {
        audioPlayerRef.current.pause();
        audioPlayerRef.current.currentTime = 0;
      } catch (e) {
        console.debug('Audio pause failed:', e);
      }
    }

    if (currentObjectUrlRef.current) {
      try {
        URL.revokeObjectURL(currentObjectUrlRef.current);
      } catch (e) {
        console.debug('Revoke object URL failed:', e);
      }
      currentObjectUrlRef.current = null;
    }

    if (ttsSafetyTimeoutRef.current) {
      clearTimeout(ttsSafetyTimeoutRef.current);
      ttsSafetyTimeoutRef.current = null;
    }
    stopVolumeSimulation();
  }, [stopVolumeSimulation]);

  const fallbackWebAudio = useCallback(
    async (blob: Blob, playbackId: number, onDone: (success: boolean) => void) => {
      try {
        if (activePlaybackIdRef.current !== playbackId) {
          onDone(false);
          return;
        }
        let ctx = sharedAudioCtxRef.current;
        if (!ctx || ctx.state === 'closed') {
          const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
          if (!AudioCtx) {
            onDone(false);
            return;
          }
          ctx = new AudioCtx();
          sharedAudioCtxRef.current = ctx;
        }
        // WebKit also uses "interrupted" after audio-session interruptions.
        if (String(ctx.state) !== 'running') {
          try {
            await ctx.resume();
          } catch {}
        }
        if (activePlaybackIdRef.current !== playbackId) {
          onDone(false);
          return;
        }
        const arrayBuf = await blob.arrayBuffer();
        const audioBuffer = await ctx.decodeAudioData(arrayBuf);
        if (activePlaybackIdRef.current !== playbackId) {
          onDone(false);
          return;
        }

        if (activeWebAudioSourceRef.current) {
          try {
            activeWebAudioSourceRef.current.stop();
            activeWebAudioSourceRef.current.disconnect();
          } catch {}
          activeWebAudioSourceRef.current = null;
        }

        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.playbackRate.value = speechSpeedRef.current;
        source.connect(ctx.destination);
        activeWebAudioSourceRef.current = source;

        source.onended = () => {
          if (activeWebAudioSourceRef.current === source) {
            activeWebAudioSourceRef.current = null;
          }
          onDone(activePlaybackIdRef.current === playbackId && !isCancelledRef.current);
        };
        source.start(0);
      } catch (e) {
        console.warn('[useTTS] Web Audio API fallback failed:', e);
        onDone(false);
      }
    },
    [],
  );

  /**
   * Plays a pre-fetched Audio Blob directly with near 0ms latency.
   */
  const playAudioBlob = useCallback(
    async (blob: Blob, playbackId: number): Promise<boolean> => {
      if (activePlaybackIdRef.current !== playbackId || isCancelledRef.current || !blob)
        return false;

      const objectUrl = URL.createObjectURL(blob);
      currentObjectUrlRef.current = objectUrl;

      return await new Promise<boolean>((resolve) => {
        if (activePlaybackIdRef.current !== playbackId || isCancelledRef.current) {
          URL.revokeObjectURL(objectUrl);
          if (currentObjectUrlRef.current === objectUrl) {
            currentObjectUrlRef.current = null;
          }
          resolve(false);
          return;
        }

        if (!audioPlayerRef.current) {
          audioPlayerRef.current = new Audio();
        }
        const audio = audioPlayerRef.current;
        audio.volume = 1.0;
        audio.playbackRate = speechSpeedRef.current;
        audio.src = objectUrl;
        try {
          audio.load();
        } catch {}

        let isCleanedUp = false;
        const cleanup = (success = false) => {
          if (isCleanedUp) return;
          isCleanedUp = true;
          activeBlobResolverRef.current = null;
          audio.onended = null;
          audio.onerror = null;
          if (currentObjectUrlRef.current === objectUrl) {
            URL.revokeObjectURL(objectUrl);
            currentObjectUrlRef.current = null;
          }
          resolve(success);
        };

        activeBlobResolverRef.current = () => cleanup(false);
        let fallbackStarted = false;
        const playFallback = () => {
          if (fallbackStarted || isCleanedUp) return;
          fallbackStarted = true;
          void fallbackWebAudio(blob, playbackId, cleanup);
        };

        audio.onended = () => cleanup(true);
        audio.onerror = () => {
          if (activePlaybackIdRef.current !== playbackId) {
            cleanup();
            return;
          }
          playFallback();
        };

        audio.play().catch((err: any) => {
          // If aborted due to interruption, cancellation, or new audio, NEVER trigger fallback WebAudio!
          if (
            activePlaybackIdRef.current !== playbackId ||
            isCancelledRef.current ||
            err?.name === 'AbortError'
          ) {
            cleanup();
            return;
          }
          playFallback();
        });
      });
    },
    [fallbackWebAudio],
  );

  /**
   * Plays a single clause/sentence via Network Google TTS with Web Audio API fallback.
   * Returns true if audio was successfully fetched and played, false otherwise.
   */
  const playNetworkClause = useCallback(
    async (clause: string, isJa: boolean, playbackId: number): Promise<boolean> => {
      if (!useAzure || activePlaybackIdRef.current !== playbackId || isCancelledRef.current)
        return false;
      const blob = await fetchTTSAudioBlob(clause, isJa ? 'ja' : 'en');
      if (activePlaybackIdRef.current !== playbackId || isCancelledRef.current || !blob)
        return false;
      return await playAudioBlob(blob, playbackId);
    },
    [playAudioBlob, useAzure],
  );

  /**
   * Plays a single clause: Prioritizes High-Quality Network Google TTS,
   * but seamlessly falls back to native browser SpeechSynthesis if network fails.
   */
  const playSingleClause = useCallback(
    async (clause: string, isJa: boolean, playbackId: number): Promise<boolean> => {
      if (activePlaybackIdRef.current !== playbackId || isCancelledRef.current) return false;

      // 1. Try High-Quality Network Google TTS first (works for both ja and en)
      try {
        const played = await playNetworkClause(clause, isJa, playbackId);
        if (played) return true;
        console.warn(
          `[useTTS] Network TTS unavailable for "${clause.substring(0, 25)}...", falling back to browser SpeechSynthesis`,
        );
      } catch (netErr) {
        console.warn('[useTTS] Network TTS failed:', netErr);
      }

      if (activePlaybackIdRef.current !== playbackId || isCancelledRef.current) return false;

      // 2. Native SpeechSynthesis Fallback
      const synth =
        synthRef.current || (typeof window !== 'undefined' ? window.speechSynthesis : null);
      if (!synth) return false;

      let currentVoices = voicesRef.current;
      if (!currentVoices || currentVoices.length === 0) {
        try {
          currentVoices = synth.getVoices() || [];
          voicesRef.current = currentVoices;
        } catch {}
      }

      if (!currentVoices || currentVoices.length === 0) {
        await new Promise<void>((r) => {
          let resolved = false;
          const onVoices = () => {
            if (resolved) return;
            resolved = true;
            try {
              currentVoices = synth.getVoices() || [];
              voicesRef.current = currentVoices;
              synth.removeEventListener('voiceschanged', onVoices);
            } catch {}
            r();
          };
          synth.addEventListener('voiceschanged', onVoices);
          setTimeout(() => {
            if (!resolved) {
              resolved = true;
              try {
                synth.removeEventListener('voiceschanged', onVoices);
              } catch {}
              r();
            }
          }, 350);
        });
      }

      if (activePlaybackIdRef.current !== playbackId || isCancelledRef.current) return false;

      const selectedVoice = selectBestVoice(currentVoices, isJa);

      try {
        if (synth && synth.paused) synth.resume();
      } catch {}

      return await new Promise<boolean>((resolve) => {
        if (activePlaybackIdRef.current !== playbackId || isCancelledRef.current || !synth) {
          resolve(false);
          return;
        }

        let isFinished = false;
        let hasStarted = false;

        let startWatchdog: ReturnType<typeof setTimeout> | null = null;
        let watchdogTimer: ReturnType<typeof setTimeout> | null = null;

        const finish = (success = false) => {
          if (isFinished) return;
          isFinished = true;
          if (startWatchdog) clearTimeout(startWatchdog);
          if (watchdogTimer) clearTimeout(watchdogTimer);
          activeUtteranceRef.current = null;
          resolve(success);
        };

        // 1200ms start watchdog: if native speech synthesis hasn't fired onstart within 1200ms, finish gracefully
        startWatchdog = setTimeout(() => {
          if (!hasStarted && !isFinished) {
            console.warn(
              '[useTTS] Native speech failed to start within 1200ms, finishing gracefully.',
            );
            try {
              synth.cancel();
            } catch {}
            finish(true);
          }
        }, 1200);

        const maxDurationMs = Math.max(3500, clause.length * 350);
        watchdogTimer = setTimeout(() => {
          if (!isFinished) {
            console.warn(
              `[useTTS] Web Speech hang detected (${maxDurationMs}ms), finishing gracefully.`,
            );
            try {
              synth.cancel();
            } catch {}
            finish();
          }
        }, maxDurationMs);

        try {
          const utterance = new SpeechSynthesisUtterance(clause);
          utterance.lang = isJa ? 'ja-JP' : 'en-US';
          utterance.rate = (isJa ? 0.92 : 0.95) * speechSpeedRef.current;
          utterance.pitch = 1.0;

          if (selectedVoice) {
            utterance.voice = selectedVoice;
          }

          activeUtteranceRef.current = utterance;
          if (typeof window !== 'undefined') {
            (window as any).__speakingUtterance = utterance;
          }

          utterance.onstart = () => {
            hasStarted = true;
            if (startWatchdog) clearTimeout(startWatchdog);
          };

          utterance.onend = () => {
            finish(true);
          };

          utterance.onerror = (event: any) => {
            if (activePlaybackIdRef.current !== playbackId || isCancelledRef.current) {
              finish();
              return;
            }
            if (event?.error === 'canceled' || event?.error === 'interrupted') {
              finish();
              return;
            }
            finish();
          };

          synth.speak(utterance);
          if (synth.paused) synth.resume();
        } catch {
          finish();
        }
      });
    },
    [playNetworkClause],
  );

  /**
   * Processes the pipelined streaming sentence queue sequentially.
   */
  const processStreamQueue = useCallback(async () => {
    if (isStreamingPlaybackActiveRef.current || isCancelledRef.current) return;
    isStreamingPlaybackActiveRef.current = true;
    const playbackId = activePlaybackIdRef.current;
    onSpeakStartRef.current();
    startVolumeSimulation();

    const isJa = languageRef.current === 'ja';

    while (!isCancelledRef.current && activePlaybackIdRef.current === playbackId) {
      if (streamQueueRef.current.length > 0) {
        const nextSentence = streamQueueRef.current.shift()!;
        const played = await playSingleClause(nextSentence, isJa, playbackId);
        if (!played && activePlaybackIdRef.current === playbackId && !isCancelledRef.current) {
          streamQueueRef.current = [];
          reportAudioFailure();
          break;
        }
      } else {
        if (isStreamCompletedRef.current) {
          break;
        }
        // Micro-wait for the next streamed sentence to arrive
        await new Promise((r) => setTimeout(r, 60));
      }
    }

    isStreamingPlaybackActiveRef.current = false;
    if (!isCancelledRef.current && activePlaybackIdRef.current === playbackId) {
      onSpeakEndRef.current();
      stopVolumeSimulation();
    }
  }, [playSingleClause, stopVolumeSimulation, reportAudioFailure]);

  const enqueueStreamSentence = useCallback(
    (sentence: string) => {
      if (playbackErrorRef.current) return;
      isCancelledRef.current = false;
      const rawClean = (sentence || '').trim();
      if (!rawClean) return;

      const isJa =
        languageRef.current === 'ja' || /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/.test(rawClean);
      const textToPlay = isJa
        ? cleanJapaneseTTS(rawClean)
        : rawClean.replace(/[*_#`~]/g, '').trim();

      if (!textToPlay) return;

      const chunks = splitIntoTTSChunks(textToPlay, 170);
      // Immediately prefetch audio blobs in parallel so upcoming sentences have 0ms delay
      if (useAzure)
        chunks.forEach((chunk) => {
          fetchTTSAudioBlob(chunk, isJa ? 'ja' : 'en').catch(() => {});
        });
      streamQueueRef.current.push(...chunks);

      if (!isStreamingPlaybackActiveRef.current) {
        activePlaybackIdRef.current += 1;
        isStreamCompletedRef.current = false;
        playbackErrorRef.current = false;
        processStreamQueue();
      }
    },
    [processStreamQueue, useAzure],
  );

  const endStreamPlayback = useCallback(() => {
    isStreamCompletedRef.current = true;
    if (!isStreamingPlaybackActiveRef.current && streamQueueRef.current.length === 0) {
      onSpeakEndRef.current();
      stopVolumeSimulation();
    }
  }, [stopVolumeSimulation]);

  const speakText = useCallback(
    async (text: string) => {
      const startTime = Date.now();
      const rawClean = (text || '').trim();
      if (!rawClean) {
        onSpeakEndRef.current();
        return;
      }

      stopSpeaking();
      const playbackId = activePlaybackIdRef.current;
      isCancelledRef.current = false;
      playbackErrorRef.current = false;

      const isJa =
        languageRef.current === 'ja' || /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/.test(rawClean);
      const textToPlay = isJa
        ? cleanJapaneseTTS(rawClean)
        : rawClean.replace(/[*_#`~]/g, '').trim();

      if (!textToPlay) {
        onSpeakEndRef.current();
        return;
      }

      setIsPreparingAudio(true);
      onAudioPreparingRef.current?.(true);

      const chunks = splitIntoTTSChunks(textToPlay, 185);
      if (chunks.length === 0) {
        setIsPreparingAudio(false);
        onAudioPreparingRef.current?.(false);
        onSpeakEndRef.current();
        return;
      }

      const onSpeechFinish = (success: boolean = true, error?: string) => {
        if (activePlaybackIdRef.current !== playbackId) return;
        setIsPreparingAudio(false);
        onAudioPreparingRef.current?.(false);
        if (watchdogIntervalRef.current) {
          clearInterval(watchdogIntervalRef.current);
          watchdogIntervalRef.current = null;
        }
        if (ttsSafetyTimeoutRef.current) {
          clearTimeout(ttsSafetyTimeoutRef.current);
          ttsSafetyTimeoutRef.current = null;
        }
        activeUtteranceRef.current = null;
        if (typeof window !== 'undefined') {
          (window as any).__speakingUtterance = null;
        }
        if (!success) reportAudioFailure();
        trackTTSTelemetry({ durationMs: Date.now() - startTime, success, error });
        onSpeakEndRef.current();
        stopVolumeSimulation();
      };

      const safetyTimeoutMs = Math.min(60000, Math.max(15000, chunks.length * 9000));
      ttsSafetyTimeoutRef.current = setTimeout(() => {
        if (activePlaybackIdRef.current === playbackId) {
          onSpeechFinish(false, `TTS timeout ${safetyTimeoutMs}ms exceeded`);
        }
      }, safetyTimeoutMs);

      // Check if native browser SpeechSynthesis has voices for this language
      const synth =
        synthRef.current || (typeof window !== 'undefined' ? window.speechSynthesis : null);
      let currentVoices = voicesRef.current;
      if (synth && (!currentVoices || currentVoices.length === 0)) {
        try {
          currentVoices = synth.getVoices() || [];
          voicesRef.current = currentVoices;
        } catch {}
      }
      const hasLanguageVoice = isJa
        ? (currentVoices || []).some((v) => v.lang.toLowerCase().startsWith('ja'))
        : (currentVoices || []).some((v) => v.lang.toLowerCase().startsWith('en'));

      // High-Quality Network Google TTS is ALWAYS used for Japanese to avoid 12s silent-hang and robotic audio
      const useNetworkTTS = useAzure && (isJa || !synth || !hasLanguageVoice);

      onSpeakStartRef.current();
      startVolumeSimulation();

      let playbackSucceeded = true;
      if (useNetworkTTS) {
        // --- HIGH-SPEED PARALLEL PREFETCH & STREAMING PLAYBACK ---
        // 1. Kick off network requests for ALL chunks in parallel AT THE SAME TIME!
        const chunkPromises = chunks.map((c) => fetchTTSAudioBlob(c, isJa ? 'ja' : 'en'));

        // 2. Play sequentially as each chunk's audio becomes ready with 0ms gap
        for (let i = 0; i < chunks.length; i++) {
          if (activePlaybackIdRef.current !== playbackId || isCancelledRef.current) break;

          const blob = await chunkPromises[i];

          if (i === 0) {
            setIsPreparingAudio(false);
            onAudioPreparingRef.current?.(false);
          }

          if (activePlaybackIdRef.current !== playbackId || isCancelledRef.current) break;

          if (blob) {
            console.log(
              `[useTTS] Chunk ${i + 1}/${chunks.length} playback started at +${Date.now() - startTime}ms: "${chunks[i].substring(0, 30)}..."`,
            );
            playbackSucceeded = await playAudioBlob(blob, playbackId);
          } else {
            console.warn(
              `[useTTS] Network chunk ${i + 1} unavailable, fallback to browser SpeechSynthesis: "${chunks[i].substring(0, 30)}..."`,
            );
            playbackSucceeded = await playSingleClause(chunks[i], isJa, playbackId);
          }
          if (!playbackSucceeded) break;
        }
      } else {
        // --- NATIVE BROWSER SPEECH SYNTHESIS ---
        for (let i = 0; i < chunks.length; i++) {
          if (activePlaybackIdRef.current !== playbackId || isCancelledRef.current) break;
          if (i === 0) {
            setIsPreparingAudio(false);
            onAudioPreparingRef.current?.(false);
          }
          playbackSucceeded = await playSingleClause(chunks[i], isJa, playbackId);
          if (!playbackSucceeded) break;
        }
      }

      if (activePlaybackIdRef.current === playbackId) {
        onSpeechFinish(playbackSucceeded, playbackSucceeded ? undefined : 'Audio playback failed');
      }
    },
    [stopSpeaking, playSingleClause, playAudioBlob, reportAudioFailure, useAzure],
  );

  return {
    speakText,
    stopSpeaking,
    audioPlayerRef,
    synthRef,
    unlockAudio,
    enqueueStreamSentence,
    endStreamPlayback,
    isPreparingAudio,
    speechSpeed,
    setSpeechSpeed,
    ttsAudioVolume,
  };
};
