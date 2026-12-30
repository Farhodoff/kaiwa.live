/**
 * README / LICENSE must match the shipped stack and must never hold secret values.
 */
/// <reference types="node" />
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const projectRoot = path.resolve(__dirname, '../../..');

function readProject(rel: string): string {
  return readFileSync(path.join(projectRoot, rel), 'utf-8');
}

const LIVE_SECRET = {
  telegramToken: /(?<![A-Za-z0-9])\d{8,10}:[A-Za-z0-9_-]{35}(?![A-Za-z0-9_-])/,
  sbSecret: /sb_secret_[A-Za-z0-9]{20,}/,
  serviceRoleJwt: /eyJ[A-Za-z0-9_-]{20,}\.eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/,
  skKey: /(?<![A-Za-z0-9])sk-[A-Za-z0-9]{20,}/,
};

describe('README and LICENSE honesty', () => {
  const readme = readProject('README.md');
  const license = readProject('LICENSE');
  const pkg = JSON.parse(readProject('package.json')) as {
    dependencies: Record<string, string>;
    devDependencies: Record<string, string>;
  };
  const envExample = readProject('.env.example');
  const ci = readProject('.github/workflows/ci.yml');
  const backup = readProject('.github/workflows/supabase_backup.yml');

  it('ships an MIT LICENSE with Farhodoff copyright', () => {
    expect(existsSync(path.join(projectRoot, 'LICENSE'))).toBe(true);
    expect(license).toMatch(/MIT License/);
    expect(license).toContain('Copyright (c) 2026 Farhodoff');
    expect(license).toContain('Permission is hereby granted, free of charge');
    expect(readme).toMatch(/\[`?LICENSE`?\]\(LICENSE\)/);
  });

  it('stack badges and tables match Vite 8 / React 18 / Vercel / Supabase / Azure Speech / DeepSeek', () => {
    expect(pkg.dependencies.react).toMatch(/^[\^~]?18\./);
    expect(pkg.devDependencies.vite).toMatch(/^[\^~]?8\./);
    expect(pkg.dependencies['microsoft-cognitiveservices-speech-sdk']).toBeDefined();
    expect(pkg.dependencies).not.toHaveProperty('tldraw');
    expect(readme).toMatch(/Vite 8/);
    expect(readme).toMatch(/React 18/);
    expect(readme).toMatch(/Vercel/);
    expect(readme).toMatch(/Supabase/);
    expect(readme).toMatch(/Azure Speech/);
    expect(readme).toMatch(/DeepSeek/);
  });

  it('does not advertise tldraw or Google Gemini as shipped product', () => {
    expect(readme).not.toMatch(/tldraw/i);
    expect(readme).not.toMatch(/Google Gemini/i);
  });

  it('documents /room/:roomId as a redirect, not a live study room', () => {
    expect(readme).toContain('/room/:roomId');
    expect(readme).toMatch(/redirect/i);
  });

  it('links in-repo API docs instead of a local file:// path', () => {
    expect(readme).not.toMatch(/file:\/\//);
    expect(readme).toContain('docs/API.md');
  });

  it('documents real env secret names and never values', () => {
    const names = [
      'VITE_SUPABASE_URL',
      'VITE_SUPABASE_ANON_KEY',
      'SERVICE_ROLE',
      'SUPABASE_SERVICE_ROLE_KEY',
      'TELEGRAM_BOT_TOKEN',
      'DEEPSEEK_API_KEY',
      'AZURE_SPEECH_KEY',
      'AZURE_SPEECH_REGION',
      'AZURE_OPENAI_API_KEY',
      'AZURE_OPENAI_ENDPOINT',
      'AZURE_OPENAI_DEPLOYMENT',
      'CRON_SECRET',
      'UPSTASH_REDIS_REST_URL',
      'UPSTASH_REDIS_REST_TOKEN',
      'VERCEL_TOKEN',
      'VERCEL_ORG_ID',
      'VERCEL_PROJECT_ID',
      'SUPABASE_DB_URL',
      'BACKUP_ENCRYPTION_PASSWORD',
    ];
    for (const name of names) {
      expect(readme).toContain(name);
    }
    expect(envExample).toContain('SERVICE_ROLE=');
    expect(envExample).toContain('DEEPSEEK_API_KEY=');
    expect(envExample).toContain('AZURE_SPEECH_KEY=');
    expect(readme).toContain("VITE_` qo'ymang");
    expect(readme).toMatch(/Hech qachon haqiqiy qiymatlarni/);
    expect(readme).toContain('VITE_TELEGRAM_BOT_TOKEN');
    expect(readme).toMatch(/Ishlatilmasin/);
  });

  it('README and LICENSE contain no live-looking secret values', () => {
    for (const src of [readme, license]) {
      expect(src).not.toMatch(LIVE_SECRET.sbSecret);
      expect(src).not.toMatch(LIVE_SECRET.telegramToken);
      expect(src).not.toMatch(LIVE_SECRET.serviceRoleJwt);
      expect(src).not.toMatch(LIVE_SECRET.skKey);
    }
  });

  it('documents production Vercel deploy and encrypted Supabase backup', () => {
    expect(ci).toContain('npx vercel deploy --prebuilt --prod');
    expect(ci).toContain('secrets.VERCEL_TOKEN');
    expect(backup).toContain('secrets.SUPABASE_DB_URL');
    expect(backup).toContain('secrets.BACKUP_ENCRYPTION_PASSWORD');
    expect(readme).toContain('npx vercel deploy --prebuilt --prod');
    expect(readme).toContain('supabase_backup.yml');
    expect(readme).toContain('ci.yml');
    expect(readme).toMatch(/production bo'lmagan/i);
  });
});
