import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error Edge serverless module
import speechUsageHandler from '../../../api/speech-usage.js';
// @ts-expect-error Edge serverless module
import * as authModule from '../../../api/_auth.js';
// @ts-expect-error Edge serverless module
import * as rateLimitModule from '../../../api/_rateLimit.js';
// @ts-expect-error Edge serverless module
import * as usageModule from '../../../api/_aiUsage.js';

describe('POST /api/speech-usage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(rateLimitModule, 'checkRateLimit').mockResolvedValue({
      allowed: true,
      remaining: 10,
      retryAfter: 0,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('rejects unauthenticated and non-POST requests', async () => {
    const unauthorized = await speechUsageHandler(
      new Request('https://kaiwa.live/api/speech-usage', { method: 'POST' }),
    );
    expect(unauthorized.status).toBe(401);

    const method = await speechUsageHandler(
      new Request('https://kaiwa.live/api/speech-usage', {
        method: 'GET',
        headers: { Authorization: `Bearer ${authModule.SUPABASE_ANON_KEY}` },
      }),
    );
    expect(method.status).toBe(405);
  });

  it('rejects token-issuance payloads because STS tokens are not billed speech', async () => {
    const res = await speechUsageHandler(
      new Request('https://kaiwa.live/api/speech-usage', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authModule.SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ kind: 'speech_token', audioMs: 0, outcome: 'completed' }),
      }),
    );
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.message).toMatch(/token issuance/i);
  });

  it('records completed, shutdown and retry STT sessions', async () => {
    const record = vi.spyOn(usageModule, 'recordSpeechUsage').mockResolvedValue({
      recorded: true,
      audioMs: 1500,
      costUsd: null,
    } as any);

    vi.spyOn(authModule, 'verifyAuth').mockResolvedValue({
      user: { id: 'learner-1' },
      error: null,
    });

    for (const outcome of ['completed', 'shutdown', 'retry'] as const) {
      const res = await speechUsageHandler(
        new Request('https://kaiwa.live/api/speech-usage', {
          method: 'POST',
          headers: {
            Authorization: 'Bearer user-jwt',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            kind: 'stt',
            audioMs: 1500,
            outcome,
            sessionId: `sessionid${outcome}12`,
          }),
        }),
      );
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.tokenIssuanceBilled).toBe(false);
      expect(body.recorded).toBe(true);
    }
    expect(record).toHaveBeenCalledTimes(3);
    expect(record.mock.calls[0][0]).toMatchObject({
      kind: 'stt',
      userId: 'learner-1',
      outcome: 'completed',
      audioMs: 1500,
    });
  });
});
