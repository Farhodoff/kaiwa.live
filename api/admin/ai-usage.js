import { verifyAuth, hasDatabaseRole } from '../_auth.js';
import { setCorsHeaders } from '../_cors.js';

export default async function handler(req, res) {
  setCorsHeaders(req, res);
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const { user } = await verifyAuth(req);
  if (!user) return res.status(401).json({ error: 'Authentication required' });
  if (!(await hasDatabaseRole(user.id, ['admin', 'superadmin']))) {
    return res.status(403).json({ error: 'Admin role required' });
  }

  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!redisUrl || !redisToken) {
    return res.status(503).json({ error: 'Usage storage is not configured' });
  }

  const date = new Date();
  const day = date.toISOString().slice(0, 10);
  const month = day.slice(0, 7);
  const providers = ['azure', 'deepseek'];
  const keys = [
    ['day', 'all', `aiusage:v1:day:${day}:all`],
    ['month', 'all', `aiusage:v1:month:${month}:all`],
    ...providers.flatMap((provider) => [
      ['day', provider, `aiusage:v1:day:${day}:provider:${provider}`],
      ['month', provider, `aiusage:v1:month:${month}:provider:${provider}`],
    ]),
  ];
  try {
    const response = await fetch(`${redisUrl.replace(/\/$/, '')}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${redisToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(keys.map(([, , key]) => ['HGETALL', key])),
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) throw new Error(`Redis returned HTTP ${response.status}`);
    const results = await response.json();
    if (!Array.isArray(results) || results.length !== keys.length || results.some((result) => result?.error)) {
      throw new Error('Invalid usage counters');
    }
    const normalize = (raw) => {
      // Upstash REST HGETALL yields a flat list [field, value, ...].
      const values = Array.isArray(raw)
        ? Object.fromEntries(Array.from({ length: Math.floor(raw.length / 2) }, (_, i) => [raw[i * 2], raw[i * 2 + 1]]))
        : raw && typeof raw === 'object' ? raw : {};
      const metric = (name) => {
        const n = Number(values[name] ?? 0);
        return Number.isFinite(n) && n >= 0 ? n : 0;
      };
      return {
        requests: metric('requests'),
        missingUsageRequests: metric('missing_usage_requests'),
        incompleteStreamRequests: metric('incomplete_stream_requests'),
        inputTokens: metric('input_tokens'),
        outputTokens: metric('output_tokens'),
        cachedInputTokens: metric('cached_input_tokens'),
        knownCostUsd: metric('cost_micro_usd') / 1_000_000,
        // If pricing was not configured for some calls, knownCostUsd is incomplete.
        costIsComplete: metric('missing_usage_requests') === 0 && metric('incomplete_stream_requests') === 0 && metric('costed_requests') === metric('requests'),
      };
    };
    const summary = { day: { date: day }, month: { date: month } };
    for (let i = 0; i < keys.length; i++) {
      const [period, provider] = keys[i];
      const counters = normalize(results[i].result);
      if (provider === 'all') Object.assign(summary[period], counters);
      else (summary[period].providers ??= {})[provider] = counters;
    }
    return res.status(200).json(summary);
  } catch (error) {
    console.error('[ai-usage-admin] Usage read failed:', error?.message);
    return res.status(502).json({ error: 'Usage counters temporarily unavailable' });
  }
}
