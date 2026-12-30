import { LOCAL_QUOTA_REQUEST } from './_quota.js';

/**
 * Distributed Rate Limiter for Vercel Serverless & Edge Runtime.
 *
 * Primary: Upstash Redis REST API (Multi-instance & cold-start safe)
 * Fallback: Sliding-window In-Memory Map (Local dev / testing environment)
 */

const WINDOW_SECONDS = 60; // 1 minute window
const MAX_REQUESTS_PER_WINDOW = 15; // Max 15 requests per minute

// Fallback in-memory store for local testing
const localIpStore = new Map();
const localUserStore = new Map();
let localChecks = 0;

// Periodically discard expired windows so long-running instances do not grow forever.
function pruneExpiredWindows() {
  if (++localChecks % 128 !== 0) return;
  const cutoff = Date.now() - WINDOW_SECONDS * 1000;
  for (const store of [localIpStore, localUserStore]) {
    for (const [key, timestamps] of store) {
      const active = timestamps.filter((time) => time > cutoff);
      if (active.length) store.set(key, active);
      else store.delete(key);
    }
  }
}

function unavailableLimiter() {
  return { allowed: false, remaining: 0, retryAfter: WINDOW_SECONDS, isDistributed: false, reason: 'RATE_LIMIT_UNAVAILABLE' };
}

function checkLocalFallback(store, key, maxLimit) {
  pruneExpiredWindows();
  const now = Date.now();
  const windowMs = WINDOW_SECONDS * 1000;
  const timestamps = (store.get(key) || []).filter((t) => now - t < windowMs);

  if (timestamps.length >= maxLimit) {
    const oldest = timestamps[0];
    const retryAfter = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    return { allowed: false, remaining: 0, retryAfter };
  }

  timestamps.push(now);
  store.set(key, timestamps);
  return { allowed: true, remaining: maxLimit - timestamps.length, retryAfter: 0 };
}

/**
 * Executes an atomic sliding/fixed window rate limit check.
 * Uses Upstash Redis pipeline via native fetch if env vars exist.
 */
export async function checkRateLimit(req, userId = null, customMaxLimit = null) {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  // Extract client IP safely
  let clientIp = 'unknown_ip';
  if (req && typeof req.headers?.get === 'function') {
    clientIp = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown_ip';
  } else if (req && req.headers) {
    clientIp = req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || 'unknown_ip';
  }
  clientIp = clientIp.split(',')[0].trim();

  let route = 'global';
  try {
    const rawUrl = req?.url || '';
    if (rawUrl.startsWith('http')) {
      route = new URL(rawUrl).pathname;
    } else if (rawUrl.startsWith('/')) {
      route = rawUrl.split('?')[0];
    }
  } catch {}

  const rateLimitKey = userId
    ? `ratelimit:${route}:user:${userId}`
    : `ratelimit:${route}:ip:${clientIp}`;
  const maxLimit =
    customMaxLimit !== null
      ? customMaxLimit
      : userId
        ? MAX_REQUESTS_PER_WINDOW
        : Math.floor(MAX_REQUESTS_PER_WINDOW / 2);

  // Explicit local test requests can still use the in-memory limiter.
  // Production must not silently fall back: serverless instances have independent memory.
  if (req?.[LOCAL_QUOTA_REQUEST] !== true && process.env.NODE_ENV === 'production' && (!redisUrl || !redisToken)) {
    return unavailableLimiter();
  }

  if (req?.[LOCAL_QUOTA_REQUEST] === true || !redisUrl || !redisToken) {
    const store = userId ? localUserStore : localIpStore;
    const key = `local:${route}:${userId || clientIp}`;
    return { ...checkLocalFallback(store, key, maxLimit), isDistributed: false };
  }

  // 1. If Upstash Redis is configured, execute atomic distributed INCR + EXPIRE
  if (redisUrl && redisToken) {
    try {
      const response = await fetch(`${redisUrl}/pipeline`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${redisToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify([
          ['INCR', rateLimitKey],
          ['EXPIRE', rateLimitKey, WINDOW_SECONDS, 'NX'],
          ['TTL', rateLimitKey],
        ]),
      });

      if (response.ok) {
        const results = await response.json();
        const count = Number(results[0]?.result);
        const ttl = Number(results[2]?.result);
        if (!Number.isFinite(count) || count < 1 || results.some((entry) => entry?.error)) {
          throw new Error('Redis rate-limit pipeline returned invalid results');
        }

        if (count > maxLimit) {
          return {
            allowed: false,
            remaining: 0,
            retryAfter: Number.isFinite(ttl) && ttl > 0 ? ttl : WINDOW_SECONDS,
            isDistributed: true,
          };
        }

        return {
          allowed: true,
          remaining: Math.max(0, maxLimit - count),
          retryAfter: 0,
          isDistributed: true,
        };
      }
    } catch (err) {
      console.warn(
        '[RateLimit] Upstash Redis call failed:',
        err?.message,
      );
    }
  }

  // Never treat instance-local memory as a distributed production safety control.
  if (process.env.NODE_ENV === 'production' && req?.[LOCAL_QUOTA_REQUEST] !== true) {
    return unavailableLimiter();
  }

  // Local development fallback only.
  const fallbackStore = userId ? localUserStore : localIpStore;
  const targetKey = userId || clientIp;
  const fallbackResult = checkLocalFallback(fallbackStore, targetKey, maxLimit);

  return {
    ...fallbackResult,
    isDistributed: false,
  };
}
