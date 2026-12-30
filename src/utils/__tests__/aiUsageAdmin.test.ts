import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error Serverless JavaScript handler has no declaration.
import handler from '../../../api/admin/ai-usage.js';

const mocks = vi.hoisted(() => ({
  verify: vi.fn(),
  hasRole: vi.fn(),
}));

vi.mock('../../../api/_auth.js', () => ({
  verifyAuth: mocks.verify,
  hasDatabaseRole: mocks.hasRole,
}));
vi.mock('../../../api/_cors.js', () => ({ setCorsHeaders: vi.fn() }));

function response() {
  const res: any = { json: vi.fn(), end: vi.fn(), setHeader: vi.fn() };
  res.status = vi.fn(() => res);
  return res;
}

describe('GET /api/admin/ai-usage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.verify.mockResolvedValue({ user: { id: 'admin-1' } });
    mocks.hasRole.mockResolvedValue(true);
    vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://redis.example');
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'secret');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('rejects anonymous and non-admin callers', async () => {
    mocks.verify.mockResolvedValueOnce({ user: null });
    const unauth = response();
    await handler({ method: 'GET' }, unauth);
    expect(unauth.status).toHaveBeenCalledWith(401);

    mocks.verify.mockResolvedValueOnce({ user: { id: 'user-1' } });
    mocks.hasRole.mockResolvedValueOnce(false);
    const forbidden = response();
    await handler({ method: 'GET' }, forbidden);
    expect(forbidden.status).toHaveBeenCalledWith(403);
  });

  it('normalizes Upstash HGETALL lists including speech providers', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () =>
        Array.from({ length: 14 }, () => ({
          result: [
            'requests',
            '2',
            'costed_requests',
            '2',
            'cost_micro_usd',
            '4000',
            'stt_audio_ms',
            '1000',
          ],
        })),
    } as Response);

    const res = response();
    await handler({ method: 'GET' }, res);
    expect(res.status).toHaveBeenCalledWith(200);
    const body = res.json.mock.calls[0][0];
    expect(body.day.requests).toBe(2);
    expect(body.day.knownCostUsd).toBe(0.004);
    expect(body.day.costIsComplete).toBe(true);
    expect(body.day.providers.azure_stt.sttAudioMs).toBe(1000);
    expect(body.day.providers.azure_tts).toBeDefined();
    expect(body.day.providers.azure_speech_token).toBeDefined();
  });

  it('fails closed when the Upstash pipeline is invalid', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => [{ result: {} }, { error: 'ERR' }],
    } as Response);
    const res = response();
    await handler({ method: 'GET' }, res);
    expect(res.status).toHaveBeenCalledWith(502);
  });
});
