import { verifyAuth, getBearerToken, SUPABASE_ANON_KEY } from './_auth.js';
import { checkRateLimit } from './_rateLimit.js';
import { setCorsHeaders } from './_cors.js';
import { recordSpeechUsage, SPEECH_USAGE_PROVIDERS } from './_aiUsage.js';

export const config = {
  runtime: 'edge',
};

const OUTCOMES = new Set(['completed', 'shutdown', 'retry', 'error']);

function jsonResponse(req, data, status = 200, extraHeaders = {}) {
  const headers = {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  };
  setCorsHeaders(req, headers);
  return new Response(JSON.stringify(data), { status, headers });
}

export default async function handler(req) {
  if (req.method === 'OPTIONS') {
    const headers = {};
    setCorsHeaders(req, headers);
    return new Response(null, { status: 204, headers });
  }
  if (req.method !== 'POST') {
    return jsonResponse(req, { error: 'Method not allowed' }, 405);
  }

  const token = getBearerToken(req);
  if (!token) {
    return jsonResponse(req, { error: 'Unauthorized' }, 401);
  }

  let authenticatedUserId = null;
  if (token === SUPABASE_ANON_KEY) {
    authenticatedUserId = null;
  } else {
    const { user, error: authError } = await verifyAuth(req);
    if (authError || !user) {
      return jsonResponse(req, { error: 'Unauthorized' }, 401);
    }
    authenticatedUserId = user.id;
  }

  const rateCheck = await checkRateLimit(req, authenticatedUserId, 60);
  if (!rateCheck.allowed) {
    return jsonResponse(
      req,
      { error: 'Too Many Requests', retryAfter: rateCheck.retryAfter },
      429,
      { 'Retry-After': String(rateCheck.retryAfter) },
    );
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return jsonResponse(req, { error: 'Bad Request', message: 'Yaroqsiz JSON formati.' }, 400);
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return jsonResponse(req, { error: 'Bad Request' }, 400);
  }
  if (body.kind !== 'stt') {
    return jsonResponse(
      req,
      { error: 'Bad Request', message: 'Faqat kind=stt qabul qilinadi. Speech token issuance billable emas.' },
      400,
    );
  }
  if (!OUTCOMES.has(body.outcome)) {
    return jsonResponse(req, { error: 'Bad Request', message: 'Yaroqsiz session outcome.' }, 400);
  }
  if (!Number.isSafeInteger(body.audioMs) || body.audioMs < 0) {
    return jsonResponse(req, { error: 'Bad Request', message: 'audioMs manfiy bo‘lmagan butun son bo‘lishi shart.' }, 400);
  }

  const result = await recordSpeechUsage({
    kind: 'stt',
    provider: SPEECH_USAGE_PROVIDERS.stt,
    route: '/api/speech-usage',
    userId: authenticatedUserId,
    audioMs: body.audioMs,
    outcome: body.outcome,
    sessionId: typeof body.sessionId === 'string' ? body.sessionId : null,
  });

  return jsonResponse(req, {
    recorded: result.recorded,
    reason: result.reason || null,
    audioMs: result.audioMs,
    costUsd: result.costUsd,
    // Token issuance is a different endpoint and is never treated as billed STT.
    tokenIssuanceBilled: false,
  });
}
