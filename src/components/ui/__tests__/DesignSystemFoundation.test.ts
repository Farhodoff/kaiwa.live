import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { saveThemePreference } from '@/hooks/useTheme';

const rootDir = path.resolve(import.meta.dirname, '../../../..');
const indexCss = fs.readFileSync(path.join(rootDir, 'src/index.css'), 'utf-8');
const mainTsx = fs.readFileSync(path.join(rootDir, 'src/main.tsx'), 'utf-8');
const tailwindConfig = fs.readFileSync(path.join(rootDir, 'tailwind.config.js'), 'utf-8');
const dashboardTsx = fs.readFileSync(path.join(rootDir, 'src/pages/DashboardPage.tsx'), 'utf-8');
const pageHeaderTsx = fs.readFileSync(
  path.join(rootDir, 'src/components/ui/PageHeader.tsx'),
  'utf-8',
);

function extractBlock(css: string, selectorRegex: RegExp): string {
  const match = css.match(selectorRegex);
  return match ? match[1] : '';
}

function parseHslVar(block: string, name: string): [number, number, number] {
  const match = block.match(new RegExp(`--${name}:\\s*([0-9.]+)\\s+([0-9.]+)%\\s+([0-9.]+)%;`));
  if (!match) {
    throw new Error(`Missing CSS variable --${name}`);
  }
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const sn = s / 100;
  const ln = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sn * Math.min(ln, 1 - ln);
  const f = (n: number) => ln - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const channel = (v: number) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrastRatio(a: [number, number, number], b: [number, number, number]): number {
  const l1 = relativeLuminance(hslToRgb(...a));
  const l2 = relativeLuminance(hslToRgb(...b));
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

describe('Design System Canonical Foundation', () => {
  it('uses src/index.css as the single CSS entrypoint and never imports legacy design-system.css', () => {
    expect(mainTsx).toContain("import './index.css'");
    expect(mainTsx).not.toContain('design-system.css');
  });

  it('defines all required semantic tokens and scales in both light and dark themes', () => {
    const lightBlock = extractBlock(indexCss, /:root\s*\{([\s\S]*?)\n\s*\}/);
    const darkBlock = extractBlock(indexCss, /\.dark\s*\{([\s\S]*?)\n\s*\}/);

    const requiredSemanticVars = [
      'background',
      'foreground',
      'surface',
      'surface-foreground',
      'surface-elevated',
      'surface-elevated-foreground',
      'primary',
      'primary-foreground',
      'success',
      'success-foreground',
      'warning',
      'warning-foreground',
      'danger',
      'danger-foreground',
      'info',
      'info-foreground',
      'border',
      'border-subtle',
      'border-strong',
    ];

    for (const token of requiredSemanticVars) {
      expect(lightBlock).toContain(`--${token}:`);
      expect(darkBlock).toContain(`--${token}:`);
    }

    for (const scaleToken of [
      '--radius-sm:',
      '--radius-md:',
      '--radius-lg:',
      '--radius-xl:',
      '--shadow-xs:',
      '--shadow-sm:',
      '--shadow-md:',
      '--text-page-title:',
      '--text-section-title:',
    ]) {
      expect(lightBlock).toContain(scaleToken);
    }

    expect(indexCss).toContain('prefers-reduced-motion: reduce');
  });

  it('maps canonical semantic tokens in tailwind.config.js without legacy hex palettes', () => {
    for (const key of [
      'surface',
      'success',
      'warning',
      'danger',
      'info',
      'border',
      'border-subtle',
    ]) {
      expect(tailwindConfig).toMatch(new RegExp(`['"]?${key}['"]?:`));
    }

    for (const deprecatedKey of [
      'bg-light',
      'surface-light',
      'cyan-light',
      'accent-red-light',
      'sumi',
      'hanko',
    ]) {
      expect(tailwindConfig).not.toMatch(new RegExp(`['"]?${deprecatedKey}['"]?:`));
    }
  });

  it('meets WCAG AA (>= 4.5:1) contrast for light and dark semantic tokens', () => {
    const lightBlock = extractBlock(indexCss, /:root\s*\{([\s\S]*?)\n\s*\}/);
    const darkBlock = extractBlock(indexCss, /\.dark\s*\{([\s\S]*?)\n\s*\}/);

    for (const [name, block] of [
      ['light', lightBlock],
      ['dark', darkBlock],
    ] as const) {
      const bg = parseHslVar(block, 'background');
      const surface = parseHslVar(block, 'surface');
      const elevated = parseHslVar(block, 'surface-elevated');
      const fg = parseHslVar(block, 'foreground');
      const mutedFg = parseHslVar(block, 'muted-foreground');

      expect(contrastRatio(fg, bg), `${name} fg/bg`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(fg, surface), `${name} fg/surface`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(fg, elevated), `${name} fg/elevated`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(mutedFg, elevated), `${name} muted-fg/elevated`).toBeGreaterThanOrEqual(
        4.5,
      );

      for (const role of ['primary', 'success', 'warning', 'danger', 'info'] as const) {
        const color = parseHslVar(block, role);
        const onRole = parseHslVar(block, `${role}-foreground`);
        expect(contrastRatio(color, bg), `${name} ${role}/bg`).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(color, surface), `${name} ${role}/surface`).toBeGreaterThanOrEqual(
          4.5,
        );
        expect(
          contrastRatio(onRole, color),
          `${name} ${role}-foreground/${role}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('binds .ds-* typography helpers and Tailwind spacing/fontSize mappings to CSS tokens', () => {
    for (const [cls, token] of [
      ['ds-page-title', 'page-title'],
      ['ds-section-title', 'section-title'],
      ['ds-item-title', 'item-title'],
      ['ds-body', 'body'],
      ['ds-caption', 'caption'],
    ] as const) {
      const ruleMatch = indexCss.match(new RegExp(`\\.${cls}\\s*\\{([\\s\\S]*?)\\}`));
      expect(ruleMatch, `Missing .${cls} rule`).toBeTruthy();
      expect(ruleMatch![1]).toContain(`font-size: var(--text-${token})`);
      expect(ruleMatch![1]).toContain(`line-height: var(--leading-${token})`);
      expect(tailwindConfig).toContain(`'${cls}'`);
      expect(tailwindConfig).toContain(`var(--text-${token})`);
    }

    for (const spaceKey of ['ds-1', 'ds-2', 'ds-3', 'ds-4', 'ds-6', 'ds-8', 'ds-section']) {
      expect(tailwindConfig).toMatch(new RegExp(`['"]?${spaceKey}['"]?:\\s*['"]var\\(--space-`));
    }

    expect(pageHeaderTsx).toMatch(/ds-(?:2|3)/);
    expect(dashboardTsx).toMatch(/ds-(?:2|3|4|6|8)/);
  });

  it('switches light and dark classes cleanly via saveThemePreference', () => {
    saveThemePreference('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    saveThemePreference('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });
});
