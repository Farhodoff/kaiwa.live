import { verifyAuth, getBearerToken, SUPABASE_ANON_KEY } from './_auth.js';
import { checkRateLimit } from './_rateLimit.js';
import { checkDailyQuota } from './_quota.js';
import { setCorsHeaders } from './_cors.js';
import { recordSpeechUsage, SPEECH_USAGE_PROVIDERS } from './_aiUsage.js';

export const config = {
  runtime: 'edge',
};

function jsonResponse(req, data, status = 200, extraHeaders = {}) {
  const headers = {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
    ...extraHeaders,
  };
  setCorsHeaders(req, headers);
  return new Response(JSON.stringify(data), { status, headers });
}

export default async function handler(req) {
  // 1. CORS Preflight
  if (req.method === 'OPTIONS') {
    const headers = {};
    setCorsHeaders(req, headers);
    return new Response(null, {
      status: 204,
      headers,
    });
  }

  if (req.method !== 'GET' && req.method !== 'POST') {
    return jsonResponse(
      req,
      {
        error: 'Method Not Allowed',
        message: "Faqat GET yoki POST so'rovlari qo'llab-quvvatlanadi.",
      },
      405,
    );
  }

  // 2. Authentication: strictly verify Supabase JWT or Anon Key
  const token = getBearerToken(req);
  if (!token) {
    return jsonResponse(
      req,
      {
        error: 'Unauthorized',
        message: 'Autentifikatsiya talab qilinadi. Authorization Bearer token yuborilishi shart.',
      },
      401,
    );
  }

  let authenticatedUserId = null;
  let userRole = 'user';

  if (token === SUPABASE_ANON_KEY) {
    if (new URL(req.url).searchParams.get('mode') !== 'guest') {
      return jsonResponse(req, { error: 'Unauthorized' }, 401);
    }
  } else {
    const { user, error: authError } = await verifyAuth(req);
    if (authError || !user) {
      return jsonResponse(
        req,
        {
          error: 'Unauthorized',
          message: "Yaroqsiz yoki muddati o'tgan autentifikatsiya sessiyasi.",
        },
        401,
      );
    }
    authenticatedUserId = user.id;
    userRole = user.app_metadata?.role || user.role || 'user';
  }

  // 3. Distributed Rate Limiter (skip for admin, generous 300 token requests/min per client)
  const isAdmin = userRole === 'admin' || userRole === 'superadmin';
  const rateCheck = isAdmin
    ? { allowed: true, remaining: 999999, retryAfter: 0 }
    : await checkRateLimit(req, authenticatedUserId, 300);
  if (!rateCheck.allowed) {
    return jsonResponse(
      req,
      {
        error: 'Too Many Requests',
        message: `Speech token so'rovlar tezligi oshdi. Iltimos ${rateCheck.retryAfter} soniyadan so'ng qayta urinib ko'ring.`,
        retryAfter: rateCheck.retryAfter,
      },
      429,
      { 'Retry-After': String(rateCheck.retryAfter) },
    );
  }

  // 4. Daily quota check (evaluated per-user or per-client IP for guest)
  const quotaCheck = await checkDailyQuota(authenticatedUserId, userRole, '', req);
  if (!quotaCheck.allowed) {
    return jsonResponse(
      req,
      {
        error: 'Quota Exceeded',
        message: quotaCheck.reason || 'Kunlik so‘rovlar limiti tugadi.',
        remainingQuota: quotaCheck.remainingQuota ?? 0,
      },
      403,
    );
  }

  // 5. Azure Speech Credentials Verification
  const azureKey = (process.env.AZURE_SPEECH_KEY || '').trim();
  const azureRegion = (process.env.AZURE_SPEECH_REGION || 'swedencentral').trim();

  if (!azureKey) {
    return jsonResponse(
      req,
      {
        error: 'Service Unavailable',
        message: 'Azure Speech xizmati sozlanmagan.',
      },
      503,
    );
  }

  // 6. Fetch Ephemeral Token from Azure Cognitive Services STS
  try {
    const stsUrl = `https://${azureRegion}.api.cognitive.microsoft.com/sts/v1.0/issueToken`;
    const stsResponse = await fetch(stsUrl, {
      method: 'POST',
      headers: {
        'Ocp-Apim-Subscription-Key': azureKey,
        'Content-Length': '0',
      },
      signal: AbortSignal.timeout(15000),
    });

    if (!stsResponse.ok) {
      console.error('[speech-token] Azure STS failed:', stsResponse.status);
      return jsonResponse(
        req,
        {
          error: 'Bad Gateway',
          message: 'Azure Speech tokenini olishda xatolik yuz berdi.',
        },
        502,
      );
    }

    const speechToken = await stsResponse.text();
    if (!speechToken || speechToken.trim().length === 0) {
      throw new Error('Azure STS returned empty token');
    }

    // Issuing an STS token is not billed Speech usage. Record it as non-billable only.
    await recordSpeechUsage({
      kind: 'speech_token',
      provider: SPEECH_USAGE_PROVIDERS.token,
      route: '/api/speech-token',
      userId: authenticatedUserId,
      outcome: 'completed',
    });

    return jsonResponse(
      req,
      {
        token: speechToken.trim(),
        region: azureRegion,
        expiresIn: 600, // Azure STS tokens are valid for 10 minutes (600s)
      },
      200,
      {
        'X-Speech-Provider': 'azure',
      },
    );
  } catch {
    console.error('[speech-token] Unexpected upstream failure');
    return jsonResponse(
      req,
      {
        error: 'Internal Server Error',
        message: 'Azure Speech xizmatiga ulanishda kutilmagan xatolik yuz berdi.',
      },
      500,
    );
  }
}
