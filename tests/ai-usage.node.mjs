import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeAiUsage, calculateUsageCost,
  createSseUsageTracker, recordAiUsage,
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
