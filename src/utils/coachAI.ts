import { supabase, supabaseAnonKey } from '../lib/supabase';
import { AIServiceError } from './aiServiceError';
import { streamChatTokens } from './chatStream';
import { captureException } from '../lib/errorTracking';
import {
  resolveSafeApiBearerToken,
  shouldRetryWithAnonKey,
  purgeOversizedCookies,
} from './authTokenSafety';

/** Azure-only conversation path. No external-provider fallback. */
export const streamCoachTokens = (
  messages: { role: string; content: string }[],
  onToken: (token: string) => void,
  isJson = false,
  signal?: AbortSignal,
) => streamChatTokens(messages, onToken, isJson, signal, '/api/coach');

export async function callCoachAI(
  prompt: string,
  systemPrompt?: string,
  isJson = false,
): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const { token: initialToken, isUserToken } = resolveSafeApiBearerToken(
    data?.session?.access_token,
    supabaseAnonKey,
  );
  const messages = [
    ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
    { role: 'user', content: prompt },
  ];
  let response = await fetch('/api/coach', {
    method: 'POST',
    credentials: 'omit',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${initialToken}`,
    },
    body: JSON.stringify({
      messages,
      ...(isJson ? { response_format: { type: 'json_object' } } : {}),
    }),
    signal: AbortSignal.timeout(45000),
  });

  if (!response.ok && shouldRetryWithAnonKey(response.status)) {
    if (response.status === 431 || response.status === 494) {
      purgeOversizedCookies();
    }
    if (isUserToken || initialToken !== supabaseAnonKey) {
      console.warn(
        `[callCoachAI] User token returned HTTP ${response.status}, retrying with anonKey...`,
      );
      response = await fetch('/api/coach', {
        method: 'POST',
        credentials: 'omit',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${supabaseAnonKey}`,
        },
        body: JSON.stringify({
          messages,
          ...(isJson ? { response_format: { type: 'json_object' } } : {}),
        }),
        signal: AbortSignal.timeout(45000),
      });
    }
  }

  if (!response.ok) {
    let customMsg = '';
    try {
      const errJson = await response.json();
      customMsg = errJson?.error?.message || errJson?.message || '';
    } catch {}
    if (!customMsg && (response.status === 494 || response.status === 431)) {
      customMsg = 'Brauzer so‘rovi sarlavhalari hajmi oshib ketdi. Kesh tozalandi.';
    }
    console.error(`[callCoachAI] Coach API returned HTTP ${response.status}: ${customMsg}`);
    captureException(
      new Error(`[callCoachAI] Coach API returned HTTP ${response.status}: ${customMsg}`),
      {
        status: response.status,
      },
    );
    throw new AIServiceError(response.status, customMsg);
  }
  const body = await response.json();
  const text = body.choices?.[0]?.message?.content;
  if (typeof text !== 'string' || !text.trim()) throw new Error('Azure AI returned no reply.');
  return text;
}
