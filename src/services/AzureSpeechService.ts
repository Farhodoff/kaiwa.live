import { supabase, supabaseAnonKey } from '../lib/supabase';
import { captureException } from '../lib/errorTracking';
import { isOversizedJwt, purgeOversizedCookies } from '../utils/authTokenSafety';

export interface AzurePronunciationWord {
  word: string;
  accuracyScore: number;
  errorType?: 'None' | 'Omission' | 'Insertion' | 'Mispronunciation';
}

export interface AzurePronunciationResult {
  accuracyScore: number;
  fluencyScore: number;
  completenessScore: number;
  pronScore: number;
  words?: AzurePronunciationWord[];
}

export interface AzureSpeechToken {
  token: string;
  region: string;
  expiresAt: number;
}

export interface AzureContinuousRecognizerOptions {
  language?: 'ja-JP' | 'en-US' | 'uz-UZ' | string;
  stream?: MediaStream;
  onSessionStopped?: () => void;
  onRecognizing?: (partialText: string) => void;
  onRecognized?: (finalText: string) => void;
  onError?: (errorMessage: string) => void;
}

export interface AzureContinuousRecognizerController {
  start: () => Promise<void>;
  stop: () => Promise<void>;
  close: () => void;
  isRecognizing: () => boolean;
}

let lastConnectionError: string | null = null;
let cachedSpeechToken: AzureSpeechToken | null = null;
let tokenFetchPromise: Promise<AzureSpeechToken | null> | null = null;

export type SpeechSessionOutcome = 'completed' | 'shutdown' | 'retry' | 'error';

export const speechUsageTelemetry = {
  report(payload: { audioMs: number; outcome: SpeechSessionOutcome; sessionId: string }): void {
    try {
      const token = cachedAuthorization || supabaseAnonKey;
      void fetch('/api/speech-usage', {
        method: 'POST',
        credentials: 'omit',
        keepalive: true,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ kind: 'stt', ...payload }),
      }).catch(() => {
        /* observability only */
      });
    } catch {
      /* recognition must continue if telemetry cannot send */
    }
  },
};

function newSpeechSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '');
  }
  return `stt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

export type SpeechAuthState =
  'authenticated' | 'refreshing' | 'session_expired' | 'anonymous' | 'error';

export const SPEECH_SESSION_EXPIRED =
  'Sessiyangiz tugadi. Gapirish mashqini davom ettirish uchun qayta kiring.';
let authState: SpeechAuthState = 'error';
let cachedAuthorization: string | null = null;
let sessionGeneration = 0;
let requiresSignIn = false;

function expireSession(): null {
  requiresSignIn = true;
  cachedSpeechToken = null;
  authState = 'session_expired';
  lastConnectionError = SPEECH_SESSION_EXPIRED;
  return null;
}

function requestSpeechToken(accessToken: string, guest: boolean) {
  const signal = typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(15000) : undefined;
  return fetch(guest ? '/api/speech-token?mode=guest' : '/api/speech-token', {
    method: 'GET',
    credentials: 'omit',
    headers: { Authorization: `Bearer ${accessToken}` },
    signal,
  });
}

export const AzureSpeechService = {
  /**
   * Fetches an ephemeral Azure Speech authorization token valid for 10 minutes.
   * Caches for 9 minutes to guarantee freshness.
   */
  async getSpeechToken(forceRefresh = false): Promise<AzureSpeechToken | null> {
    if (tokenFetchPromise) return tokenFetchPromise;
    const generation = sessionGeneration;
    tokenFetchPromise = (async () => {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (generation !== sessionGeneration) return null;
        if (error) return expireSession();
        let accessToken = data.session?.access_token;
        let guest = !data.session;
        if (!guest && (!accessToken || accessToken === supabaseAnonKey)) return expireSession();
        if (guest && requiresSignIn) return expireSession();
        const oversizedToken = !guest && isOversizedJwt(accessToken);
        if (oversizedToken) {
          console.warn(
            '[AzureSpeechService] User JWT exceeds header limit, falling back to guest speech token...',
          );
          guest = true;
          accessToken = supabaseAnonKey;
        } else {
          accessToken = accessToken || supabaseAnonKey;
          if (!guest) requiresSignIn = true;
        }
        authState = guest ? 'anonymous' : 'authenticated';
        if (
          !forceRefresh &&
          cachedAuthorization === accessToken &&
          cachedSpeechToken &&
          cachedSpeechToken.expiresAt > Date.now() + 60000
        ) {
          return cachedSpeechToken;
        }

        let res = await requestSpeechToken(accessToken, guest);
        if (generation !== sessionGeneration) return null;
        if (res.status === 401 && !guest) {
          authState = 'refreshing';
          const { data: refreshed, error: refreshError } = await supabase.auth.refreshSession();
          if (generation !== sessionGeneration) return null;
          const refreshedToken = refreshed.session?.access_token;
          if (
            refreshError ||
            !refreshedToken ||
            refreshedToken === accessToken ||
            refreshedToken === supabaseAnonKey ||
            refreshed.session?.user?.id !== data.session?.user?.id
          ) {
            return expireSession();
          }
          accessToken = refreshedToken;
          authState = 'authenticated';
          res = await requestSpeechToken(accessToken, false);
          if (generation !== sessionGeneration) return null;
          if (res.status === 401) return expireSession();
          authState = 'authenticated';
        }

        if (!res.ok && !guest && res.status !== 503 && typeof window !== 'undefined') {
          if (res.status === 431 || res.status === 494) {
            purgeOversizedCookies();
          }
          // Gracefully fallback to guest token if user token failed (e.g. 401, 494 or network glitch)
          console.warn(
            `[AzureSpeechService] User token returned HTTP ${res.status}, trying guest fallback...`,
          );
          const guestRes = await requestSpeechToken(supabaseAnonKey, true);
          if (guestRes.ok) {
            res = guestRes;
            accessToken = supabaseAnonKey;
            authState = 'anonymous';
          }
        }

        if (!res.ok) {
          authState = 'error';
          cachedSpeechToken = null;
          lastConnectionError =
            res.status === 401
              ? 'Kirish sessiyasi tasdiqlanmadi.'
              : res.status === 403
                ? 'Nutqni tanish so‘rovlari limiti tugagan.'
                : res.status === 429
                  ? 'So‘rovlar juda tez yuborildi. Biroz kuting.'
                  : res.status === 431 || res.status === 494
                    ? 'Brauzer keshini tozalab qayta urinib ko‘ring.'
                    : 'Ovoz xizmatiga ulanib bo‘lmadi. Qayta urinib ko‘ring.';
          console.error(`[AzureSpeechService] Failed to obtain speech token: HTTP ${res.status}`);
          captureException(
            new Error(`[AzureSpeechService] Speech token failed: HTTP ${res.status}`),
            {
              status: res.status,
              guest,
              authState,
            },
          );
          return null;
        }

        const issued = await res.json();
        if (generation !== sessionGeneration) return null;
        if (!issued?.token || !issued?.region) {
          authState = 'error';
          lastConnectionError = 'Azure token javobi yaroqsiz.';
          captureException(new Error('[AzureSpeechService] Invalid STS token response payload'), {
            issued,
          });
          return null;
        }

        lastConnectionError = null;
        cachedAuthorization = accessToken;
        cachedSpeechToken = {
          token: issued.token,
          region: issued.region,
          expiresAt: Date.now() + (issued.expiresIn || 600) * 1000,
        };
        return cachedSpeechToken;
      } catch (err: any) {
        if (generation !== sessionGeneration) return null;
        if (authState === 'refreshing') return expireSession();
        authState = 'error';
        lastConnectionError = 'Ovozli xizmatga ulanishda vaqtinchalik uzilish yuz berdi.';
        console.error('[AzureSpeechService] Unexpected error getting speech token:', err);
        const errMsg = String(err?.message || err || '');
        const isBenignNetworkError =
          errMsg.includes('Load failed') ||
          errMsg.includes('Failed to fetch') ||
          errMsg.includes('NetworkError') ||
          errMsg.includes('AbortError') ||
          err?.name === 'AbortError';
        if (!isBenignNetworkError) {
          captureException(err, { context: 'AzureSpeechService.getSpeechToken.catch' });
        }
        return null;
      } finally {
        tokenFetchPromise = null;
      }
    })();

    return tokenFetchPromise;
  },

  /**
   * Quick verification whether Azure Speech services are ready and configured.
   */
  getLastConnectionError(): string | null {
    return lastConnectionError;
  },

  async isAzureSpeechAvailable(): Promise<boolean> {
    const tokenData = await this.getSpeechToken();
    return Boolean(tokenData?.token && tokenData?.region);
  },

  /**
   * Clears the cached speech token (e.g. upon user logout or authentication error).
   */
  getAuthState(): SpeechAuthState {
    return authState;
  },

  clearTokenCache(resetLock = false): void {
    sessionGeneration++;
    authState = 'error';
    cachedAuthorization = null;
    cachedSpeechToken = null;
    lastConnectionError = null;
    if (resetLock) {
      requiresSignIn = false;
    }
  },

  /**
   * Dynamically loads the official Microsoft Cognitive Services Speech SDK.
   * Keeps main initial bundle light by only loading when microphone or speech coach opens.
   */
  async getSDK() {
    return await import('microsoft-cognitiveservices-speech-sdk');
  },

  /**
   * Creates a continuous Speech Recognizer using microphone audio stream and Azure Neural STT.
   */
  async createContinuousRecognizer(
    options: AzureContinuousRecognizerOptions = {},
  ): Promise<AzureContinuousRecognizerController | null> {
    const tokenData = await this.getSpeechToken();
    if (!tokenData) {
      return null;
    }

    const SpeechSDK = await this.getSDK();
    const speechConfig = SpeechSDK.SpeechConfig.fromAuthorizationToken(
      tokenData.token,
      tokenData.region,
    );
    speechConfig.speechRecognitionLanguage = options.language || 'ja-JP';

    // Enable detailed profanity and casing handling
    speechConfig.setProfanity(SpeechSDK.ProfanityOption.Raw);

    let audioConfig: any;
    try {
      audioConfig = options.stream
        ? SpeechSDK.AudioConfig.fromStreamInput(options.stream)
        : SpeechSDK.AudioConfig.fromDefaultMicrophoneInput();
    } catch (micErr) {
      console.warn('[AzureSpeechService] Microphone input configuration error:', micErr);
      options.onError?.('Mikrofonga ulanishda xatolik yuz berdi.');
      return null;
    }

    const recognizer = new SpeechSDK.SpeechRecognizer(speechConfig, audioConfig);
    let active = false;
    let closed = false;
    let startPromise: Promise<void> | null = null;
    let stopPromise: Promise<void> | null = null;
    let refreshTimer: ReturnType<typeof setTimeout> | null = null;
    let speechSessionId: string | null = null;
    let speechSessionStartedAt = 0;
    let speechSessionReported = false;
    const reportSpeechSession = (outcome: SpeechSessionOutcome) => {
      if (speechSessionReported || !speechSessionId) return;
      speechSessionReported = true;
      const audioMs = speechSessionStartedAt ? Math.max(0, Date.now() - speechSessionStartedAt) : 0;
      speechUsageTelemetry.report({
        audioMs,
        outcome,
        sessionId: speechSessionId,
      });
      speechSessionStartedAt = 0;
    };
    const clearRefreshTimer = () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = null;
    };
    const refreshAuthorization = async (forceRefresh = false) => {
      const freshToken = await this.getSpeechToken(forceRefresh);
      if (closed) return;
      if (!freshToken) throw new Error('Azure Speech tokenini yangilab bo‘lmadi.');
      recognizer.authorizationToken = freshToken.token;
    };
    const scheduleRefresh = () => {
      clearRefreshTimer();
      refreshTimer = setTimeout(
        async () => {
          if (!active || closed) return;
          try {
            await refreshAuthorization(true);
            if (active && !closed) scheduleRefresh();
          } catch {
            options.onError?.('Azure Speech bilan aloqa uzildi. Qayta urinib ko‘ring.');
          }
        },
        8 * 60 * 1000,
      );
    };

    recognizer.recognizing = (_sender: any, event: any) => {
      if (event?.result?.text) {
        options.onRecognizing?.(event.result.text);
      }
    };

    recognizer.recognized = (_sender: any, event: any) => {
      if (event?.result?.text && event.result.text.trim()) {
        options.onRecognized?.(event.result.text.trim());
      }
    };

    recognizer.sessionStopped = () => {
      active = false;
      clearRefreshTimer();
      reportSpeechSession('shutdown');
      if (!closed) options.onSessionStopped?.();
    };

    recognizer.canceled = (_sender: any, event: any) => {
      active = false;
      clearRefreshTimer();
      const isCancellationError =
        event?.reason === SpeechSDK.CancellationReason?.Error ||
        event?.reason === 1 ||
        (Boolean(event?.errorCode) && event.errorCode !== SpeechSDK.CancellationErrorCode?.NoError);
      if (isCancellationError && event?.errorDetails) {
        console.warn('[AzureSpeechService] Recognizer error details:', event.errorDetails);
        reportSpeechSession('error');
        options.onError?.(event.errorDetails);
      } else {
        reportSpeechSession('shutdown');
      }
    };

    return {
      start: () => {
        if (closed || active) return Promise.resolve();
        if (startPromise) return startPromise;
        startPromise = (async () => {
          await refreshAuthorization();
          if (closed) return;
          await new Promise<void>((resolve, reject) => {
            recognizer.startContinuousRecognitionAsync(
              () => {
                if (!closed) {
                  active = true;
                  speechSessionId = newSpeechSessionId();
                  speechSessionStartedAt = Date.now();
                  speechSessionReported = false;
                  scheduleRefresh();
                } else {
                  reportSpeechSession('shutdown');
                }
                resolve();
              },
              (err: any) => {
                active = false;
                speechSessionId = newSpeechSessionId();
                speechSessionStartedAt = 0;
                speechSessionReported = false;
                reportSpeechSession('retry');
                reject(err);
              },
            );
          });
        })().finally(() => {
          startPromise = null;
        });
        return startPromise;
      },
      stop: () => {
        if (stopPromise) return stopPromise;
        stopPromise = (async () => {
          // Avoid racing a stop against the asynchronous SDK start callback.
          if (startPromise) await startPromise.catch(() => {});
          clearRefreshTimer();
          if (!active || closed) return;
          await new Promise<void>((resolve, reject) => {
            recognizer.stopContinuousRecognitionAsync(
              () => {
                active = false;
                reportSpeechSession('completed');
                resolve();
              },
              (err: any) => reject(err),
            );
          });
        })().finally(() => {
          stopPromise = null;
        });
        return stopPromise;
      },
      close: () => {
        if (closed) return;
        closed = true;
        clearRefreshTimer();
        reportSpeechSession('shutdown');
        // The SDK's stop is asynchronous: closing immediately can race the
        // microphone shutdown. Close exactly once after the stop callback.
        const finalize = () => {
          active = false;
          try {
            recognizer.close();
          } catch {
            // Ignore cleanup errors.
          }
        };
        if (!active) {
          finalize();
        } else {
          try {
            recognizer.stopContinuousRecognitionAsync(finalize, finalize);
          } catch {
            finalize();
          }
        }
      },
      isRecognizing: () => active,
    };
  },

  /**
   * Evaluates Japanese or target language pronunciation against a reference sentence.
   * Returns Accuracy, Fluency, Completeness, and Overall Pronunciation scores (0-100).
   */
  async assessPronunciation(
    referenceText: string,
    language = 'ja-JP',
  ): Promise<AzurePronunciationResult | null> {
    const tokenData = await this.getSpeechToken();
    if (!tokenData) return null;

    const SpeechSDK = await this.getSDK();
    const speechConfig = SpeechSDK.SpeechConfig.fromAuthorizationToken(
      tokenData.token,
      tokenData.region,
    );
    speechConfig.speechRecognitionLanguage = language;

    // Pronunciation Assessment configuration
    const pronConfig = new SpeechSDK.PronunciationAssessmentConfig(
      referenceText,
      SpeechSDK.PronunciationAssessmentGradingSystem.HundredMark,
      SpeechSDK.PronunciationAssessmentGranularity.Word,
      true, // enable miscue detection
    );

    const audioConfig = SpeechSDK.AudioConfig.fromDefaultMicrophoneInput();
    const recognizer = new SpeechSDK.SpeechRecognizer(speechConfig, audioConfig);
    pronConfig.applyTo(recognizer);

    return new Promise((resolve) => {
      recognizer.recognizeOnceAsync(
        (result: any) => {
          try {
            if (result.reason === SpeechSDK.ResultReason.RecognizedSpeech) {
              const pronResult = SpeechSDK.PronunciationAssessmentResult.fromResult(result);
              const jsonDetails = JSON.parse(
                result.properties.getProperty(
                  SpeechSDK.PropertyId.SpeechServiceResponse_JsonResult,
                ) || '{}',
              );

              const wordsList: AzurePronunciationWord[] =
                jsonDetails?.NBest?.[0]?.Words?.map((w: any) => ({
                  word: w.Word,
                  accuracyScore: w.PronunciationAssessment?.AccuracyScore ?? 0,
                  errorType: w.PronunciationAssessment?.ErrorType ?? 'None',
                })) || [];

              resolve({
                accuracyScore: Math.round(pronResult.accuracyScore || 0),
                fluencyScore: Math.round(pronResult.fluencyScore || 0),
                completenessScore: Math.round(pronResult.completenessScore || 0),
                pronScore: Math.round(pronResult.pronunciationScore || 0),
                words: wordsList,
              });
            } else {
              resolve(null);
            }
          } catch (e) {
            console.warn('[AzureSpeechService] Error parsing pronunciation assessment:', e);
            resolve(null);
          } finally {
            recognizer.close();
          }
        },
        (err: any) => {
          console.warn('[AzureSpeechService] Pronunciation assessment failed:', err);
          recognizer.close();
          resolve(null);
        },
      );
    });
  },
};
