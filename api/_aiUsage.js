/**
 * Provider-reported usage accounting. Observability only: no spending limit is enforced.
 * Prices are configured per provider/deployment; unknown prices are NOT zero.
 */

const DAY_TTL_SECONDS = 3 * 86400;
const MONTH_TTL_SECONDS = 45 * 86400;
const SPEECH_SESSION_TTL_SECONDS = 86400;
const MAX_TTS_CHARACTERS = 10_000;
const MAX_STT_AUDIO_MS = 2 * 60 * 60 * 1000;
const REDIS_TIMEOUT_MS = 4000;

export const SPEECH_USAGE_PROVIDERS = {
  tts: 'azure_tts',
  stt: 'azure_stt',
  token: 'azure_speech_token',
  ttsFallback: 'google_tts',
};

function nonnegativeInt(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function rate(name, env) {
  const value = String(env[name] ?? '').trim();
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function sanitizePriceSlug(value) {
  return String(value || '')
    .trim()
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toUpperCase();
}

function firstRate(names, env) {
  for (const name of names) {
    const value = rate(name, env);
    if (value !== null) return value;
  }
  return null;
}

export function normalizeAiUsage(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const input = nonnegativeInt(raw.prompt_tokens);
  const output = nonnegativeInt(raw.completion_tokens);
  if (input === null || output === null) return null;
  const cached = nonnegativeInt(raw.prompt_tokens_details?.cached_tokens)
    ?? nonnegativeInt(raw.prompt_cache_hit_tokens) ?? 0;
  return {
    inputTokens: input, outputTokens: output,
    cachedInputTokens: Math.min(cached, input),
    totalTokens: nonnegativeInt(raw.total_tokens) ?? input + output,
  };
}

/** Azure deployment-specific rates win over the generic Azure pair; DeepSeek Reasoner is distinct from Chat. */
export function calculateUsageCost(usage, provider, model, env = process.env) {
  if (!usage) return null;
  const prefix = provider === 'azure' ? 'AZURE' : provider === 'deepseek' ? 'DEEPSEEK' : null;
  if (!prefix) return null;
  const modelSlug = sanitizePriceSlug(model);
  const names = (kind) => {
    if (prefix === 'DEEPSEEK') {
      return model === 'deepseek-reasoner'
        ? [`AI_PRICE_DEEPSEEK_REASONER_${kind}_USD_PER_1M`]
        : [`AI_PRICE_DEEPSEEK_${kind}_USD_PER_1M`];
    }
    const candidates = [];
    if (modelSlug) candidates.push(`AI_PRICE_AZURE_${modelSlug}_${kind}_USD_PER_1M`);
    candidates.push(`AI_PRICE_AZURE_${kind}_USD_PER_1M`);
    return candidates;
  };
  const inputRate = firstRate(names('INPUT'), env);
  const outputRate = firstRate(names('OUTPUT'), env);
  const cachedRate = firstRate(names('CACHED_INPUT'), env);
  if (inputRate === null || outputRate === null || (usage.cachedInputTokens > 0 && cachedRate === null)) return null;
  const uncached = usage.inputTokens - usage.cachedInputTokens;
  return (uncached * inputRate + usage.cachedInputTokens * (cachedRate ?? 0)
    + usage.outputTokens * outputRate) / 1_000_000;
}

/** Spoken-text Unicode characters. SSML wrapper tags are not counted; the invoice remains authoritative. */
export function countTtsBillableCharacters(text) {
  if (typeof text !== 'string') return null;
  const count = Array.from(text).length;
  if (count < 1 || count > MAX_TTS_CHARACTERS) return null;
  return count;
}

export function normalizeSttAudioMs(value) {
  const n = nonnegativeInt(value);
  if (n === null) return null;
  return Math.min(n, MAX_STT_AUDIO_MS);
}

export function calculateSpeechCost({ kind, characters = 0, audioMs = 0 }, env = process.env) {
  if (kind === 'tts') {
    const ratePerMillion = rate('AI_PRICE_AZURE_TTS_NEURAL_USD_PER_1M_CHARS', env);
    const count = nonnegativeInt(characters);
    if (ratePerMillion === null || count === null) return null;
    return (count * ratePerMillion) / 1_000_000;
  }
  if (kind === 'stt') {
    const hourly = rate('AI_PRICE_AZURE_STT_USD_PER_HOUR', env);
    const ms = normalizeSttAudioMs(audioMs);
    if (hourly === null || ms === null) return null;
    return (ms / 3_600_000) * hourly;
  }
  return null;
}

export function parseRedisHash(raw) {
  if (Array.isArray(raw)) {
    const values = {};
    for (let i = 0; i + 1 < raw.length; i += 2) values[String(raw[i])] = raw[i + 1];
    return values;
  }
  if (raw && typeof raw === 'object') return raw;
  return {};
}

export function summarizeUsageCounters(raw) {
  const values = parseRedisHash(raw);
  const metric = (name) => {
    const n = Number(values[name] ?? 0);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  };
  const requests = metric('requests');
  const missingUsageRequests = metric('missing_usage_requests');
  const incompleteStreamRequests = metric('incomplete_stream_requests');
  const incompleteSessions = metric('incomplete_sessions');
  const costedRequests = metric('costed_requests');
  const nonBillableRequests = metric('non_billable_requests');
  return {
    requests,
    missingUsageRequests,
    incompleteStreamRequests,
    incompleteSessions,
    shutdownSessions: metric('shutdown_sessions'),
    retrySessions: metric('retry_sessions'),
    fallbackRequests: metric('fallback_requests'),
    inputTokens: metric('input_tokens'),
    outputTokens: metric('output_tokens'),
    cachedInputTokens: metric('cached_input_tokens'),
    ttsCharacters: metric('tts_characters'),
    sttAudioMs: metric('stt_audio_ms'),
    speechTokenRequests: metric('speech_token_requests'),
    knownCostUsd: metric('cost_micro_usd') / 1_000_000,
    costIsComplete:
      missingUsageRequests === 0 &&
      incompleteStreamRequests === 0 &&
      incompleteSessions === 0 &&
      costedRequests + nonBillableRequests === requests,
  };
}

export function validateRedisPipelineResults(results, expectedLength) {
  return Array.isArray(results)
    && results.length === expectedLength
    && results.every((entry) => entry && typeof entry === 'object' && !entry.error);
}

/** Tracks the provider's final SSE usage event across arbitrary UTF-8 chunks. */
export function createSseUsageTracker() {
  const decoder = new TextDecoder();
  let remainder = '';
  let usage = null;
  let completed = false;
  function consume(chunk) {
    remainder += decoder.decode(chunk, { stream: true });
    const lines = remainder.split(/\r?\n/);
    remainder = lines.pop() ?? '';
    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (data === '[DONE]') { completed = true; continue; }
      try {
        const parsed = JSON.parse(data);
        if (parsed?.usage) usage = normalizeAiUsage(parsed.usage) ?? usage;
      } catch { /* other SSE events are not usage */ }
    }
  }
  return { consume, getUsage: () => usage, wasCompleted: () => completed };
}

function periodKeys(providerKey, userId, now) {
  const day = now.toISOString().slice(0, 10);
  const month = day.slice(0, 7);
  const keys = [
    [`aiusage:v1:day:${day}:all`, DAY_TTL_SECONDS],
    [`aiusage:v1:month:${month}:all`, MONTH_TTL_SECONDS],
    [`aiusage:v1:day:${day}:provider:${providerKey}`, DAY_TTL_SECONDS],
    [`aiusage:v1:month:${month}:provider:${providerKey}`, MONTH_TTL_SECONDS],
  ];
  if (userId) {
    keys.push([`aiusage:v1:day:${day}:user:${userId}`, DAY_TTL_SECONDS]);
    keys.push([`aiusage:v1:month:${month}:user:${userId}`, MONTH_TTL_SECONDS]);
  }
  return keys;
}

function incrementCommands(keys, increments) {
  const commands = [];
  for (const [key, ttl] of keys) {
    for (const [field, amount] of increments) commands.push(['HINCRBY', key, field, amount]);
    commands.push(['EXPIRE', key, ttl, 'NX']);
  }
  return commands;
}

async function runRedisPipeline(commands, env, fetchImpl) {
  const redisUrl = env.UPSTASH_REDIS_REST_URL;
  const redisToken = env.UPSTASH_REDIS_REST_TOKEN;
  if (!redisUrl || !redisToken) return { ok: false, reason: 'redis_not_configured' };
  const response = await fetchImpl(`${String(redisUrl).replace(/\/$/, '')}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${redisToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
    signal: AbortSignal.timeout(REDIS_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Redis HTTP ${response.status}`);
  const results = await response.json();
  if (!validateRedisPipelineResults(results, commands.length)) throw new Error('Redis pipeline failed');
  return { ok: true, results };
}

export async function recordAiUsage({ provider, model, route, userId, usage, streamComplete = null, env = process.env, fetchImpl = fetch, now = new Date() }) {
  const normalized = normalizeAiUsage(usage);
  if (!normalized) console.warn('[ai-usage] Provider did not report valid token usage', { provider, route });
  const costUsd = calculateUsageCost(normalized, provider, model, env);
  // Do not log user IDs, prompts, answers, IP addresses or API keys.
  console.info('[ai-usage]', JSON.stringify({ provider, model, route, ...(normalized ?? {}), missingUsage: !normalized, incompleteStream: streamComplete === false, costUsd, priceConfigured: costUsd !== null }));
  if (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN) {
    return { recorded: false, reason: 'redis_not_configured', usage: normalized, costUsd };
  }

  const providerKey = String(provider).replace(/[^a-z0-9_-]/gi, '_');
  const increments = normalized
    ? [
        ['requests', 1], ['input_tokens', normalized.inputTokens],
        ['output_tokens', normalized.outputTokens],
        ['cached_input_tokens', normalized.cachedInputTokens],
      ]
    : [['requests', 1], ['missing_usage_requests', 1]];
  if (streamComplete === false) increments.push(['incomplete_stream_requests', 1]);
  if (costUsd !== null) {
    increments.push(['cost_micro_usd', Math.round(costUsd * 1_000_000)]);
    increments.push(['costed_requests', 1]);
  }
  try {
    const commands = incrementCommands(periodKeys(providerKey, userId, now), increments);
    const result = await runRedisPipeline(commands, env, fetchImpl);
    if (!result.ok) return { recorded: false, reason: result.reason, usage: normalized, costUsd };
    return { recorded: true, usage: normalized, costUsd };
  } catch (error) {
    console.warn('[ai-usage] Redis accounting failed', error?.message);
    return { recorded: false, reason: 'redis_error', usage: normalized, costUsd };
  }
}

function sanitizeSessionId(sessionId) {
  const value = String(sessionId || '').trim();
  if (!/^[A-Za-z0-9_-]{8,80}$/.test(value)) return null;
  return value;
}

export async function recordSpeechUsage({
  kind,
  provider,
  route,
  userId,
  characters = 0,
  audioMs = 0,
  outcome = null,
  sessionId = null,
  env = process.env,
  fetchImpl = fetch,
  now = new Date(),
}) {
  const spokenCharacters = kind === 'tts' || kind === 'tts_fallback'
    ? (typeof characters === 'number'
      ? (nonnegativeInt(characters) !== null && characters >= 1 && characters <= MAX_TTS_CHARACTERS ? characters : null)
      : countTtsBillableCharacters(characters))
    : 0;
  const sessionAudioMs = kind === 'stt' ? normalizeSttAudioMs(audioMs) : 0;
  const hasUsage = kind === 'speech_token'
    ? true
    : kind === 'tts' || kind === 'tts_fallback'
      ? Number(spokenCharacters) > 0
      : sessionAudioMs !== null && sessionAudioMs !== undefined;
  const azureTts = kind === 'tts' && provider !== SPEECH_USAGE_PROVIDERS.ttsFallback;
  const costUsd = azureTts && hasUsage
    ? calculateSpeechCost({ kind: 'tts', characters: spokenCharacters || 0 }, env)
    : kind === 'stt' && hasUsage
      ? calculateSpeechCost({ kind: 'stt', audioMs: sessionAudioMs || 0 }, env)
      : null;

  console.info('[ai-usage-speech]', JSON.stringify({
    kind, provider, route, outcome,
    characters: spokenCharacters || 0,
    audioMs: sessionAudioMs || 0,
    missingUsage: !hasUsage,
    costUsd,
    priceConfigured: costUsd !== null,
    tokenIssuanceBilled: false,
  }));

  if (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN) {
    return { recorded: false, reason: 'redis_not_configured', costUsd, characters: spokenCharacters || 0, audioMs: sessionAudioMs || 0 };
  }

  const defaultProvider =
    kind === 'tts' ? SPEECH_USAGE_PROVIDERS.tts
    : kind === 'stt' ? SPEECH_USAGE_PROVIDERS.stt
    : kind === 'speech_token' ? SPEECH_USAGE_PROVIDERS.token
    : kind === 'tts_fallback' ? SPEECH_USAGE_PROVIDERS.ttsFallback
    : kind;
  const providerKey = String(provider || defaultProvider).replace(/[^a-z0-9_-]/gi, '_');
  const increments = [['requests', 1]];
  if (kind === 'speech_token') {
    increments.push(['speech_token_requests', 1], ['non_billable_requests', 1]);
  } else if (!hasUsage) {
    increments.push(['missing_usage_requests', 1]);
  }
  if ((kind === 'tts' || kind === 'tts_fallback') && spokenCharacters) {
    increments.push(['tts_characters', spokenCharacters]);
  }
  if (kind === 'stt' && sessionAudioMs) increments.push(['stt_audio_ms', sessionAudioMs]);
  if (outcome === 'shutdown') increments.push(['shutdown_sessions', 1], ['incomplete_sessions', 1]);
  if (outcome === 'retry') increments.push(['retry_sessions', 1], ['incomplete_sessions', 1]);
  if (outcome === 'error') increments.push(['incomplete_sessions', 1]);
  if (outcome === 'fallback' || kind === 'tts_fallback') {
    increments.push(['fallback_requests', 1], ['non_billable_requests', 1]);
  }
  if (costUsd !== null) {
    increments.push(['cost_micro_usd', Math.round(costUsd * 1_000_000)], ['costed_requests', 1]);
  }

  try {
    const safeSessionId = sanitizeSessionId(sessionId);
    if (kind === 'stt' && safeSessionId) {
      const sessionKey = `aiusage:v1:speech-session:${safeSessionId}`;
      const claimed = await runRedisPipeline(
        [['SET', sessionKey, '1', 'NX', 'EX', SPEECH_SESSION_TTL_SECONDS]],
        env,
        fetchImpl,
      );
      if (!claimed.ok) return { recorded: false, reason: claimed.reason, costUsd, characters: spokenCharacters || 0, audioMs: sessionAudioMs || 0 };
      if (claimed.results[0]?.result == null) {
        return { recorded: false, reason: 'duplicate_session', costUsd, characters: spokenCharacters || 0, audioMs: sessionAudioMs || 0 };
      }
    }
    const commands = incrementCommands(periodKeys(providerKey, userId, now), increments);
    const result = await runRedisPipeline(commands, env, fetchImpl);
    if (!result.ok) return { recorded: false, reason: result.reason, costUsd, characters: spokenCharacters || 0, audioMs: sessionAudioMs || 0 };
    return { recorded: true, costUsd, characters: spokenCharacters || 0, audioMs: sessionAudioMs || 0 };
  } catch (error) {
    console.warn('[ai-usage-speech] Redis accounting failed', error?.message);
    return { recorded: false, reason: 'redis_error', costUsd, characters: spokenCharacters || 0, audioMs: sessionAudioMs || 0 };
  }
}
