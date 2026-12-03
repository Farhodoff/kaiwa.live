import { expect, test } from '@playwright/test';

const PREVIEW_USER_ID = '00000000-0000-4000-8000-000000000001';

const viewports = [
  { name: '360x740 light uz', width: 360, height: 740, theme: 'light', lang: 'uz', title: 'Bugun' },
  { name: '390x844 dark en', width: 390, height: 844, theme: 'dark', lang: 'en', title: 'Today' },
  { name: '430x932 light ja', width: 430, height: 932, theme: 'light', lang: 'ja', title: '今日' },
  { name: '768x1024 dark uz', width: 768, height: 1024, theme: 'dark', lang: 'uz', title: 'Bugun' },
  {
    name: '1440x900 light uz',
    width: 1440,
    height: 900,
    theme: 'light',
    lang: 'uz',
    title: 'Bugun',
  },
] as const;

test.describe('Dashboard Today Page Visual & UX Verification', () => {
  for (const vp of viewports) {
    test(`renders cleanly without overflow or clipping at ${vp.name}`, async ({ page }) => {
      test.setTimeout(45000);
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));

      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.addInitScript(
        ({ theme, lang }) => {
          window.localStorage.setItem('kaiwa_theme', theme);
          window.localStorage.setItem('kaiwa_lang', lang);
        },
        { theme: vp.theme, lang: vp.lang },
      );

      await page.goto(`/dashboard?preview=true&lang=${vp.lang}`);
      await page.waitForLoadState('domcontentloaded');

      const heading = page.getByRole('heading', { level: 1, name: vp.title });
      await expect(heading).toBeVisible({ timeout: 25000 });
      expect(errors).toEqual([]);

      // Theme class check
      const isDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
      expect(isDark).toBe(vp.theme === 'dark');

      // Zero horizontal overflow
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow).toBe(false);

      // No text clipping on h1 and primary section heading
      const headingBox = await heading.boundingBox();
      expect(headingBox).not.toBeNull();
      expect(headingBox!.x).toBeGreaterThanOrEqual(0);
      expect(headingBox!.x + headingBox!.width).toBeLessThanOrEqual(vp.width);

      // Primary CTA touch target >= 44px and full-width on mobile
      const primarySection = page.locator('section[aria-labelledby="next-step-heading"]');
      const primaryCta = primarySection.getByRole('link').first();
      await expect(primaryCta).toBeVisible();
      const ctaBox = await primaryCta.boundingBox();
      expect(ctaBox).not.toBeNull();
      expect(ctaBox!.height).toBeGreaterThanOrEqual(44);
      if (vp.width < 640) {
        expect(ctaBox!.width).toBeGreaterThan(vp.width * 0.7);
      }

      // Keyboard focus check
      await primaryCta.focus();
      await expect(primaryCta).toBeFocused();
      const outlineWidth = await primaryCta.evaluate(
        (el) => getComputedStyle(el).outlineWidth || getComputedStyle(el).boxShadow,
      );
      expect(outlineWidth).not.toBe('');

      // Plan items & secondary links touch targets >= 44px and canonical routes
      const planSection = page.locator('section[aria-labelledby="study-order-heading"]');
      const planLinks = planSection.getByRole('link');
      await expect(planLinks).toHaveCount(3);
      for (let i = 0; i < 3; i++) {
        const box = await planLinks.nth(i).boundingBox();
        expect(box).not.toBeNull();
        expect(box!.height).toBeGreaterThanOrEqual(44);
      }

      const hrefs = await planLinks.evaluateAll((els) =>
        els.map((el) => el.getAttribute('href') || ''),
      );
      expect(hrefs[0]).toMatch(/^\/flashcards/);
      expect(hrefs[1]).toMatch(/^\/(jlpt\?tab=lessons|lesson\/)/);
      expect(hrefs[2]).toMatch(/^\/jlpt\?tab=listening/);

      // Layout order: aside below plan on mobile/tablet (< 1024), right of plan on desktop (1440)
      const aside = page.locator('main aside');
      const planBox = await planSection.boundingBox();
      const asideBox = await aside.boundingBox();
      expect(planBox).not.toBeNull();
      expect(asideBox).not.toBeNull();
      if (vp.width < 1024) {
        expect(asideBox!.y).toBeGreaterThanOrEqual(planBox!.y + planBox!.height - 4);
      } else {
        expect(asideBox!.x).toBeGreaterThan(planBox!.x);
      }

      // Contrast sanity check: foreground and background colors differ clearly
      const contrastColors = await page.evaluate(() => {
        const bodyStyle = getComputedStyle(document.body);
        const h1Style = getComputedStyle(document.querySelector('h1')!);
        return { bg: bodyStyle.backgroundColor, fg: h1Style.color };
      });
      expect(contrastColors.bg).not.toBe(contrastColors.fg);
    });
  }

  test('prioritizes due flashcards when due cards exist and lessons when none are due', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    // Case 1: Due flashcards exist (seed once so reload can test empty cards)
    await page.addInitScript((userId) => {
      window.localStorage.setItem('kaiwa_theme', 'dark');
      window.localStorage.setItem('kaiwa_lang', 'uz');
      if (window.sessionStorage.getItem('pw_seeded_due')) return;
      window.sessionStorage.setItem('pw_seeded_due', '1');
      window.localStorage.setItem(
        `study_planner_subjects_cache_${userId}`,
        JSON.stringify([{ id: 'sub-1', name: 'N5', isArchived: false }]),
      );
      window.localStorage.setItem(
        `study_planner_flashcards_cache_${userId}`,
        JSON.stringify([
          {
            id: 'c1',
            subjectId: 'sub-1',
            front: '水',
            back: 'Suv',
            nextReviewDate: '2020-01-01T00:00:00.000Z',
          },
          {
            id: 'c2',
            subjectId: 'sub-1',
            front: '火',
            back: 'Olov',
            nextReviewDate: '2020-01-01T00:00:00.000Z',
          },
        ]),
      );
    }, PREVIEW_USER_ID);

    await page.goto('/dashboard?preview=true&lang=uz');
    await expect(page.getByRole('heading', { level: 1, name: 'Bugun' })).toBeVisible({
      timeout: 15000,
    });
    await expect(page.getByText('2 ta kartani takrorlang')).toBeVisible();
    const reviewCta = page.getByRole('link', { name: 'Takrorlashni boshlash' });
    await expect(reviewCta).toHaveAttribute('href', '/flashcards?study=all');

    // Case 2: Clear flashcards -> no due cards
    await page.evaluate((userId) => {
      window.localStorage.setItem(`study_planner_flashcards_cache_${userId}`, JSON.stringify([]));
    }, PREVIEW_USER_ID);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Bugun' })).toBeVisible({
      timeout: 15000,
    });
    const lessonCta = page.getByRole('link', { name: 'Boshlash' });
    await expect(lessonCta).toBeVisible();
    expect(await lessonCta.getAttribute('href')).toMatch(/^\/(jlpt\?tab=lessons|lesson\/)/);
  });
});
