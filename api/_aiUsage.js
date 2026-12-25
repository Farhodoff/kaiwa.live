/**
 * Provider-reported token accounting. Observability only: no spending limit is enforced.
 * Prices are configured per provider/deployment; unknown prices are NOT zero.
 */
function nonnegativeInt(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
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

function rate(name, env) {
  const value = String(env[name] ?? '').trim();
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

export function calculateUsageCost(usage, provider, model, env = process.env) {
  if (!usage) return null;
  const prefix = provider === 'azure' ? 'AZURE' : provider === 'deepseek' ? 'DEEPSEEK' : null;
  if (!prefix) return null;
  const suffix = prefix === 'DEEPSEEK' && model === 'deepseek-reasoner' ? '_REASONER' : '';
  const inputRate = rate(`AI_PRICE_${prefix}${suffix}_INPUT_USD_PER_1M`, env);
  const outputRate = rate(`AI_PRICE_${prefix}${suffix}_OUTPUT_USD_PER_1M`, env);
  const cachedRate = rate(`AI_PRICE_${prefix}${suffix}_CACHED_INPUT_USD_PER_1M`, env);
  if (inputRate === null || outputRate === null || (usage.cachedInputTokens > 0 && cachedRate === null)) return null;
  const uncached = usage.inputTokens - usage.cachedInputTokens;
  return (uncached * inputRate + usage.cachedInputTokens * (cachedRate ?? 0)
    + usage.outputTokens * outputRate) / 1_000_000;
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

export async function recordAiUsage({ provider, model, route, userId, usage, streamComplete = null, env = process.env, fetchImpl = fetch, now = new Date() }) {
  const normalized = normalizeAiUsage(usage);
  if (!normalized) console.warn('[ai-usage] Provider did not report valid token usage', { provider, route });
  const costUsd = calculateUsageCost(normalized, provider, model, env);
  // Do not log user IDs, prompts, answers, IP addresses or API keys.
  console.info('[ai-usage]', JSON.stringify({ provider, model, route, ...(normalized ?? {}), missingUsage: !normalized, incompleteStream: streamComplete === false, costUsd, priceConfigured: costUsd !== null }));
  const redisUrl = env.UPSTASH_REDIS_REST_URL;
  const redisToken = env.UPSTASH_REDIS_REST_TOKEN;
  if (!redisUrl || !redisToken) return { recorded: false, reason: 'redis_not_configured', usage: normalized, costUsd };

  const day = now.toISOString().slice(0, 10);
  const month = day.slice(0, 7);
  const providerKey = provider.replace(/[^a-z0-9_-]/gi, '_');
  const keys = [
    [`aiusage:v1:day:${day}:all`, 3 * 86400],
    [`aiusage:v1:month:${month}:all`, 45 * 86400],
    [`aiusage:v1:day:${day}:provider:${providerKey}`, 3 * 86400],
    [`aiusage:v1:month:${month}:provider:${providerKey}`, 45 * 86400],
  ];
  if (userId) {
    keys.push([`aiusage:v1:day:${day}:user:${userId}`, 3 * 86400]);
    keys.push([`aiusage:v1:month:${month}:user:${userId}`, 45 * 86400]);
  }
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
  const commands = [];
  for (const [key, ttl] of keys) {
    for (const [field, amount] of increments) commands.push(['HINCRBY', key, field, amount]);
    commands.push(['EXPIRE', key, ttl, 'NX']);
  }
  try {
    const response = await fetchImpl(`${redisUrl.replace(/\/$/, '')}/pipeline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${redisToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(commands),
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) throw new Error(`Redis HTTP ${response.status}`);
    const results = await response.json();
    if (!Array.isArray(results) || results.length !== commands.length || results.some((r) => r?.error))
      throw new Error('Redis pipeline failed');
    return { recorded: true, usage: normalized, costUsd };
  } catch (error) {
    console.warn('[ai-usage] Redis accounting failed', error?.message);
    return { recorded: false, reason: 'redis_error', usage: normalized, costUsd };
  }
}
