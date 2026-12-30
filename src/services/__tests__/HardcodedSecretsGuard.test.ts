/**
 * Guards against re-introducing live secrets into the tree.
 *
 * Real service_role JWTs, sb_secret_ values, Telegram bot tokens, and
 * DeepSeek/Azure private keys must live in env vars (documented in
 * .env.example). Public Supabase anon/publishable keys may remain hardcoded.
 */
/// <reference types="node" />
import { describe, it, expect } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const projectRoot = path.resolve(__dirname, '../../..');

function readProject(rel: string): string {
  return readFileSync(path.join(projectRoot, rel), 'utf-8');
}

const SKIP_DIRS = new Set([
  'node_modules',
  'dist',
  'build',
  'coverage',
  '.git',
  '__tests__',
  'backups',
  'public',
]);

const CODE_EXT = /\.(ts|tsx|js|jsx|mjs|cjs|sql|yml|yaml|sh|md|example)$/;
const TEST_FILE = /\.(test|spec)\.(ts|tsx|js|jsx)$/;

function collectFiles(dir: string, acc: string[] = []): string[] {
  const full = path.join(projectRoot, dir);
  if (!existsSync(full)) return acc;
  for (const entry of readdirSync(full, { withFileTypes: true })) {
    if (entry.name.startsWith('.') && entry.name !== '.github' && entry.name !== '.env.example') {
      continue;
    }
    if (SKIP_DIRS.has(entry.name)) continue;
    const rel = path.join(dir, entry.name);
    if (entry.isDirectory()) collectFiles(rel, acc);
    else if (CODE_EXT.test(entry.name) && !TEST_FILE.test(entry.name)) acc.push(rel);
  }
  return acc;
}

describe('hardcoded secrets guard', () => {
  const files = [
    ...collectFiles('api'),
    ...collectFiles('scripts'),
    ...collectFiles('server'),
    ...collectFiles('supabase'),
    ...collectFiles('src'),
    ...collectFiles('.github'),
    '.env.example',
    'README.md',
    'LICENSE',
  ];

  it('documents server secrets as placeholders in .env.example', () => {
    const example = readProject('.env.example');
    const required = [
      'VITE_SUPABASE_URL=',
      'VITE_SUPABASE_ANON_KEY=',
      'SERVICE_ROLE=',
      'TELEGRAM_BOT_TOKEN=',
      'DEEPSEEK_API_KEY=',
      'AZURE_OPENAI_API_KEY=',
      'AZURE_SPEECH_KEY=',
    ];
    for (const key of required) {
      expect(example).toContain(key);
    }
    expect(example).toContain('never prefix with VITE_');
  });

  it('.env.example placeholders are not live-looking secret values', () => {
    const example = readProject('.env.example');
    const functionsExample = readProject('supabase/functions/.env.example');
    for (const src of [example, functionsExample]) {
      expect(src).not.toMatch(/sb_secret_[A-Za-z0-9]{20,}/);
      expect(src).not.toMatch(/(?<![A-Za-z0-9])\d{8,10}:[A-Za-z0-9_-]{35}(?![A-Za-z0-9_-])/);
      expect(src).not.toMatch(/eyJ[A-Za-z0-9_-]{20,}\.eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/);
      expect(src).not.toMatch(/(?<![A-Za-z0-9])sk-[A-Za-z0-9]{20,}/);
    }
  });

  it('production sources have no hardcoded service_role JWT, sb_secret_, Telegram bot token, or sk- keys', () => {
    const telegramToken = /(?<![A-Za-z0-9])\d{8,10}:[A-Za-z0-9_-]{35}(?![A-Za-z0-9_-])/;
    const sbSecret = /sb_secret_[A-Za-z0-9]{20,}/;
    const serviceRoleJwt = /eyJ[A-Za-z0-9_-]{20,}\.eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/;
    const skKey = /(?<![A-Za-z0-9])sk-[A-Za-z0-9]{20,}/;

    const offenders: string[] = [];
    for (const rel of files) {
      const content = readProject(rel);
      if (
        telegramToken.test(content) ||
        sbSecret.test(content) ||
        serviceRoleJwt.test(content) ||
        skKey.test(content)
      ) {
        offenders.push(rel);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('server handlers read secrets from process.env / Deno.env, not string fallbacks', () => {
    expect(readProject('api/deepseek.js')).toContain('process.env.DEEPSEEK_API_KEY');
    expect(readProject('api/deepseek.js')).not.toMatch(/DEEPSEEK_API_KEY\s*\|\|\s*['"]sk-/);
    expect(readProject('api/feedback.js')).toContain('process.env.TELEGRAM_BOT_TOKEN');
    expect(readProject('api/feedback.js')).not.toMatch(/TELEGRAM_BOT_TOKEN\s*\|\|\s*['"]\d+:/);
    expect(readProject('api/_auth.js')).toMatch(
      /process\.env\.(SERVICE_ROLE|SUPABASE_SERVICE_ROLE_KEY)/,
    );
    expect(readProject('api/coach.js')).toContain('process.env.AZURE_OPENAI_API_KEY');
    expect(readProject('api/tts.js')).toContain('process.env.AZURE_SPEECH_KEY');
    expect(readProject('supabase/functions/deepseek/index.ts')).toContain(
      "Deno.env.get('DEEPSEEK_API_KEY')",
    );
    expect(readProject('supabase/functions/telegram-bot/index.ts')).toContain(
      "Deno.env.get('TELEGRAM_BOT_TOKEN')",
    );
  });

  it('keeps public Supabase publishable key as an allowed client fallback', () => {
    const src = readProject('src/lib/supabase.ts');
    expect(src).toContain('DEFAULT_SUPABASE_ANON_KEY');
    expect(src).toContain('sb_publishable_');
    expect(src).toContain('VITE_SUPABASE_ANON_KEY');
  });
});
