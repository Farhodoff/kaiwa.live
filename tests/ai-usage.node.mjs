import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeAiUsage, calculateUsageCost, calculateSpeechCost,
  countTtsBillableCharacters, createSseUsageTracker, recordAiUsage,
  recordSpeechUsage, parseRedisHash, summarizeUsageCounters,
  validateRedisPipelineResults, SPEECH_USAGE_PROVIDERS,
} from '../api/_aiUsage.js';

const prices = {
  AI_PRICE_AZURE_INPUT_USD_PER_1M: '2',
  AI_PRICE_AZURE_OUTPUT_USD_PER_1M: '8',
  AI_PRICE_AZURE_CACHED_INPUT_USD_PER_1M: '1',
};

test('provider-reported token usage and cached input are normalized', () => {
  const result = normalizeAiUsage({
    prompt_tokens: 1000, completion_tokens: 500,
    prompt_tokens_details: { cached_tokens: 200 },
    total_tokens: 1500,
  });
  assert.deepEqual(result, {
    inputTokens: 1000, outputTokens: 500,
    cachedInputTokens: 200, totalTokens: 1500,
  });
  assert.equal(calculateUsageCost(result, 'azure', 'deployment', prices), 0.0058);
});

test('cost is unknown when a model price is missing (not $0)', () => {
  const usage = normalizeAiUsage({ prompt_tokens: 100, completion_tokens: 50 });
  assert.equal(calculateUsageCost(usage, 'azure', 'deployment', {}), null);
  assert.equal(calculateUsageCost(usage, 'azure', 'deployment', prices), 0.0006);
  assert.equal(normalizeAiUsage({ prompt_tokens: '100', completion_tokens: 50 }), null);
});

test('stream usage can be received split between network chunks', () => {
  const tracker = createSseUsageTracker();
  tracker.consume(new TextEncoder().encode('data: {"usage":{"prompt_tokens":1'));
  tracker.consume(new TextEncoder().encode('2,"completion_tokens":3}}\n\ndata: [DONE]\n\n'));
  assert.deepEqual(tracker.getUsage(), {
    inputTokens: 12, outputTokens: 3, cachedInputTokens: 0, totalTokens: 15,
  });
  assert.equal(tracker.wasCompleted(), true);
});

test('global, provider and user daily/monthly counters without quota blocking', async () => {
  let pipeline;
  const result = await recordAiUsage({
    provider: 'azure', model: 'deployment', route: '/api/coach', userId: 'test-user',
    usage: { prompt_tokens: 100, completion_tokens: 50 },
    env: { ...prices, UPSTASH_REDIS_REST_URL: 'https://redis.example', UPSTASH_REDIS_REST_TOKEN: 'secret' },
    now: new Date('2026-12-25T21:00:00Z'),
    fetchImpl: async (_url, options) => {
      pipeline = JSON.parse(options.body);
      return { ok: true, json: async () => pipeline.map(() => ({ result: 1 })) };
    },
  });
  assert.equal(result.recorded, true);
  assert.equal(pipeline.filter((cmd) => cmd[0] === 'HINCRBY' && cmd[2] === 'requests').length, 6);
  assert.ok(pipeline.some((cmd) => cmd[1] === 'aiusage:v1:month:2026-12:all'));
  assert.ok(pipeline.some((cmd) => cmd[2] === 'cost_micro_usd' && cmd[3] === 600));
  assert.equal(pipeline.filter((cmd) => cmd[2] === 'costed_requests').length, 6);
});

test('Redis failure does not interrupt an already successful AI response', async () => {
  const result = await recordAiUsage({
    provider: 'deepseek', model: 'deepseek-chat', route: '/api/deepseek',
    usage: { prompt_tokens: 10, completion_tokens: 20 },
    env: { UPSTASH_REDIS_REST_URL: 'https://redis.example', UPSTASH_REDIS_REST_TOKEN: 'secret' },
    fetchImpl: async () => { throw Error('offline'); },
  });
  assert.equal(result.recorded, false);
  assert.equal(result.costUsd, null);
});


test('missing provider usage is counted explicitly and does not appear fully priced', async () => {
  let commands;
  const result = await recordAiUsage({
    provider: 'azure', model: 'deployment', route: '/api/coach',
    userId: null, usage: undefined,
    env: { UPSTASH_REDIS_REST_URL: 'https://redis.example', UPSTASH_REDIS_REST_TOKEN: 'secret' },
    fetchImpl: async (_url, options) => {
      commands = JSON.parse(options.body);
      return { ok: true, json: async () => commands.map(() => ({ result: 1 })) };
    },
  });
  assert.equal(result.recorded, true);
  assert.equal(result.usage, null);
  assert.ok(commands.some((cmd) => cmd[2] === 'missing_usage_requests' && cmd[3] === 1));
  assert.ok(!commands.some((cmd) => cmd[2] === 'costed_requests'));
});


test('interrupted SSE is counted separately from missing provider usage', async () => {
  const tracker = createSseUsageTracker();
  tracker.consume(new TextEncoder().encode('data: {"choices":[{"delta":{"content":"hello"}}]}\n\n'));
  assert.equal(tracker.wasCompleted(), false);
  assert.equal(tracker.getUsage(), null);
  let commands;
  const result = await recordAiUsage({
    provider: 'deepseek', model: 'deepseek-chat', route: '/api/deepseek',
    usage: tracker.getUsage(), streamComplete: tracker.wasCompleted(),
    env: { UPSTASH_REDIS_REST_URL: 'https://redis.example', UPSTASH_REDIS_REST_TOKEN: 'secret' },
    fetchImpl: async (_url, options) => {
      commands = JSON.parse(options.body);
      return { ok: true, json: async () => commands.map(() => ({ result: 1 })) };
    },
  });
  assert.equal(result.recorded, true);
  assert.ok(commands.some((cmd) => cmd[2] === 'incomplete_stream_requests' && cmd[3] === 1));
  assert.ok(commands.some((cmd) => cmd[2] === 'missing_usage_requests' && cmd[3] === 1));
  assert.ok(!commands.some((cmd) => cmd[2] === 'costed_requests'));
});

test('completed SSE with provider-reported usage is not flagged incomplete', async () => {
  const tracker = createSseUsageTracker();
  tracker.consume(new TextEncoder().encode('data: {"usage":{"prompt_tokens":5,"completion_tokens":7}}\n\ndata: [DONE]\n\n'));
  assert.equal(tracker.wasCompleted(), true);
  let commands;
  await recordAiUsage({
    provider: 'azure', model: 'deployment', route: '/api/coach',
    usage: { prompt_tokens: 5, completion_tokens: 7 }, streamComplete: tracker.wasCompleted(),
    env: { ...prices, UPSTASH_REDIS_REST_URL: 'https://redis.example', UPSTASH_REDIS_REST_TOKEN: 'secret' },
    fetchImpl: async (_url, options) => {
      commands = JSON.parse(options.body);
      return { ok: true, json: async () => commands.map(() => ({ result: 1 })) };
    },
  });
  assert.ok(!commands.some((cmd) => cmd[2] === 'incomplete_stream_requests'));
});

test('Azure deployment-specific rates win over the generic Azure pair', () => {
  const usage = normalizeAiUsage({ prompt_tokens: 1000, completion_tokens: 0 });
  const env = {
    ...prices,
    AI_PRICE_AZURE_KAIWA_COACH_INPUT_USD_PER_1M: '10',
    AI_PRICE_AZURE_KAIWA_COACH_OUTPUT_USD_PER_1M: '30',
    AI_PRICE_AZURE_KAIWA_COACH_CACHED_INPUT_USD_PER_1M: '1',
  };
  assert.equal(calculateUsageCost(usage, 'azure', 'kaiwa-coach', env), 0.01);
  assert.equal(calculateUsageCost(usage, 'azure', 'other-deployment', env), 0.002);
});

test('DeepSeek Reasoner does not inherit Chat prices', () => {
  const usage = normalizeAiUsage({ prompt_tokens: 100, completion_tokens: 50 });
  const chatOnly = {
    AI_PRICE_DEEPSEEK_INPUT_USD_PER_1M: '0.28',
    AI_PRICE_DEEPSEEK_OUTPUT_USD_PER_1M: '0.42',
  };
  assert.equal(calculateUsageCost(usage, 'deepseek', 'deepseek-chat', chatOnly), 0.000049);
  assert.equal(calculateUsageCost(usage, 'deepseek', 'deepseek-reasoner', chatOnly), null);
});

test('speech costs stay unknown without configured Azure Speech rates', () => {
  assert.equal(countTtsBillableCharacters('こんにちは'), 5);
  assert.equal(calculateSpeechCost({ kind: 'tts', characters: 1000 }, {}), null);
  assert.equal(
    calculateSpeechCost({ kind: 'tts', characters: 1_000_000 }, { AI_PRICE_AZURE_TTS_NEURAL_USD_PER_1M_CHARS: '16' }),
    16,
  );
  assert.equal(calculateSpeechCost({ kind: 'stt', audioMs: 3_600_000 }, {}), null);
  assert.equal(
    calculateSpeechCost({ kind: 'stt', audioMs: 1_800_000 }, { AI_PRICE_AZURE_STT_USD_PER_HOUR: '1' }),
    0.5,
  );
  assert.equal(calculateSpeechCost({ kind: 'speech_token', characters: 10 }, { AI_PRICE_AZURE_TTS_NEURAL_USD_PER_1M_CHARS: '16' }), null);
});

test('Upstash HGETALL flat arrays and invalid pipelines are validated', () => {
  const fromList = parseRedisHash(['requests', '3', 'cost_micro_usd', '1500', 'costed_requests', '3']);
  const summary = summarizeUsageCounters(['requests', '3', 'cost_micro_usd', '1500', 'costed_requests', '3']);
  assert.equal(fromList.requests, '3');
  assert.equal(summary.requests, 3);
  assert.equal(summary.knownCostUsd, 0.0015);
  assert.equal(summary.costIsComplete, true);
  const incomplete = summarizeUsageCounters({ requests: 2, costed_requests: 1, missing_usage_requests: 0 });
  assert.equal(incomplete.costIsComplete, false);
  const tokenOnly = summarizeUsageCounters({ requests: 4, speech_token_requests: 4, non_billable_requests: 4 });
  assert.equal(tokenOnly.costIsComplete, true);
  assert.equal(tokenOnly.speechTokenRequests, 4);
  assert.equal(validateRedisPipelineResults([{ result: 1 }, { result: 1 }], 2), true);
  assert.equal(validateRedisPipelineResults([{ result: 1 }, { error: 'ERR' }], 2), false);
  assert.equal(validateRedisPipelineResults([{ result: 1 }], 2), false);
});

test('Azure Neural TTS characters are counted and Google fallback is not billed', async () => {
  let pipeline;
  const priced = await recordSpeechUsage({
    kind: 'tts',
    provider: SPEECH_USAGE_PROVIDERS.tts,
    route: '/api/tts',
    characters: 1000,
    env: {
      AI_PRICE_AZURE_TTS_NEURAL_USD_PER_1M_CHARS: '16',
      UPSTASH_REDIS_REST_URL: 'https://redis.example',
      UPSTASH_REDIS_REST_TOKEN: 'secret',
    },
    now: new Date('2026-12-31T00:00:00Z'),
    fetchImpl: async (_url, options) => {
      pipeline = JSON.parse(options.body);
      return { ok: true, json: async () => pipeline.map(() => ({ result: 1 })) };
    },
  });
  assert.equal(priced.recorded, true);
  assert.equal(priced.costUsd, 0.016);
  assert.ok(pipeline.some((cmd) => cmd[1] === 'aiusage:v1:day:2026-12-31:provider:azure_tts'));
  assert.ok(pipeline.some((cmd) => cmd[2] === 'tts_characters' && cmd[3] === 1000));
  assert.ok(pipeline.some((cmd) => cmd[2] === 'costed_requests'));

  let fallback;
  const google = await recordSpeechUsage({
    kind: 'tts_fallback',
    provider: SPEECH_USAGE_PROVIDERS.ttsFallback,
    route: '/api/tts',
    characters: 1000,
    outcome: 'fallback',
    env: {
      AI_PRICE_AZURE_TTS_NEURAL_USD_PER_1M_CHARS: '16',
      UPSTASH_REDIS_REST_URL: 'https://redis.example',
      UPSTASH_REDIS_REST_TOKEN: 'secret',
    },
    fetchImpl: async (_url, options) => {
      fallback = JSON.parse(options.body);
      return { ok: true, json: async () => fallback.map(() => ({ result: 1 })) };
    },
  });
  assert.equal(google.costUsd, null);
  assert.ok(fallback.some((cmd) => cmd[2] === 'non_billable_requests'));
  assert.ok(!fallback.some((cmd) => cmd[2] === 'costed_requests'));
});

test('speech token issuance is recorded as non-billable and is not STT', async () => {
  let pipeline;
  const result = await recordSpeechUsage({
    kind: 'speech_token',
    provider: SPEECH_USAGE_PROVIDERS.token,
    route: '/api/speech-token',
    env: {
      AI_PRICE_AZURE_STT_USD_PER_HOUR: '1',
      UPSTASH_REDIS_REST_URL: 'https://redis.example',
      UPSTASH_REDIS_REST_TOKEN: 'secret',
    },
    fetchImpl: async (_url, options) => {
      pipeline = JSON.parse(options.body);
      return { ok: true, json: async () => pipeline.map(() => ({ result: 1 })) };
    },
  });
  assert.equal(result.recorded, true);
  assert.equal(result.costUsd, null);
  assert.ok(pipeline.some((cmd) => cmd[2] === 'speech_token_requests'));
  assert.ok(pipeline.some((cmd) => cmd[2] === 'non_billable_requests'));
  assert.ok(!pipeline.some((cmd) => cmd[2] === 'stt_audio_ms'));
  assert.ok(!pipeline.some((cmd) => cmd[2] === 'costed_requests'));
});

test('STT sessions, shutdowns, retries and duplicate session ids are accounted', async () => {
  const env = {
    AI_PRICE_AZURE_STT_USD_PER_HOUR: '1',
    UPSTASH_REDIS_REST_URL: 'https://redis.example',
    UPSTASH_REDIS_REST_TOKEN: 'secret',
  };
  const calls = [];
  const fetchImpl = async (_url, options) => {
    const body = JSON.parse(options.body);
    calls.push(body);
    if (body[0]?.[0] === 'SET') {
      const already = calls.filter((item) => item[0]?.[0] === 'SET').length > 1;
      return { ok: true, json: async () => [{ result: already ? null : 'OK' }] };
    }
    return { ok: true, json: async () => body.map(() => ({ result: 1 })) };
  };

  const completed = await recordSpeechUsage({
    kind: 'stt', provider: SPEECH_USAGE_PROVIDERS.stt, route: '/api/speech-usage',
    audioMs: 3_600_000, outcome: 'completed', sessionId: 'session-abc-12345',
    env, fetchImpl,
  });
  assert.equal(completed.recorded, true);
  assert.equal(completed.costUsd, 1);
  assert.ok(calls[1].some((cmd) => cmd[2] === 'stt_audio_ms' && cmd[3] === 3_600_000));

  const duplicate = await recordSpeechUsage({
    kind: 'stt', provider: SPEECH_USAGE_PROVIDERS.stt, route: '/api/speech-usage',
    audioMs: 3_600_000, outcome: 'completed', sessionId: 'session-abc-12345',
    env, fetchImpl,
  });
  assert.equal(duplicate.recorded, false);
  assert.equal(duplicate.reason, 'duplicate_session');

  let shutdownCmds;
  await recordSpeechUsage({
    kind: 'stt', provider: SPEECH_USAGE_PROVIDERS.stt, route: '/api/speech-usage',
    audioMs: 5000, outcome: 'shutdown', sessionId: 'session-shut-9999',
    env, fetchImpl: async (_url, options) => {
      const body = JSON.parse(options.body);
      if (body[0]?.[0] === 'SET') return { ok: true, json: async () => [{ result: 'OK' }] };
      shutdownCmds = body;
      return { ok: true, json: async () => body.map(() => ({ result: 1 })) };
    },
  });
  assert.ok(shutdownCmds.some((cmd) => cmd[2] === 'shutdown_sessions'));
  assert.ok(shutdownCmds.some((cmd) => cmd[2] === 'incomplete_sessions'));

  let retryCmds;
  await recordSpeechUsage({
    kind: 'stt', provider: SPEECH_USAGE_PROVIDERS.stt, route: '/api/speech-usage',
    audioMs: 0, outcome: 'retry', sessionId: 'session-retry-0001',
    env, fetchImpl: async (_url, options) => {
      const body = JSON.parse(options.body);
      if (body[0]?.[0] === 'SET') return { ok: true, json: async () => [{ result: 'OK' }] };
      retryCmds = body;
      return { ok: true, json: async () => body.map(() => ({ result: 1 })) };
    },
  });
  assert.ok(retryCmds.some((cmd) => cmd[2] === 'retry_sessions'));

  const redisDown = await recordSpeechUsage({
    kind: 'stt', provider: SPEECH_USAGE_PROVIDERS.stt, route: '/api/speech-usage',
    audioMs: 1000, outcome: 'error',
    env, fetchImpl: async () => { throw new Error('offline'); },
  });
  assert.equal(redisDown.recorded, false);
  assert.equal(redisDown.reason, 'redis_error');
});

test('invalid Upstash pipeline results fail closed without counting as recorded', async () => {
  const result = await recordAiUsage({
    provider: 'azure', model: 'kaiwa-coach', route: '/api/coach',
    usage: { prompt_tokens: 1, completion_tokens: 1 },
    env: { ...prices, UPSTASH_REDIS_REST_URL: 'https://redis.example', UPSTASH_REDIS_REST_TOKEN: 'secret' },
    fetchImpl: async () => ({ ok: true, json: async () => [{ result: 1 }, { error: 'WRONGTYPE' }] }),
  });
  assert.equal(result.recorded, false);
  assert.equal(result.reason, 'redis_error');
});
