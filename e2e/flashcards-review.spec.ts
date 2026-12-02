import { expect, test } from '@playwright/test';

const PREVIEW_USER_ID = '00000000-0000-4000-8000-000000000001';

const viewports = [
  {
    name: '360x740 light uz',
    width: 360,
    height: 740,
    theme: 'light',
    lang: 'uz',
    title: 'Takrorlash',
  },
  { name: '390x844 dark en', width: 390, height: 844, theme: 'dark', lang: 'en', title: 'Review' },
  { name: '430x932 light ja', width: 430, height: 932, theme: 'light', lang: 'ja', title: '復習' },
  {
    name: '768x1024 dark uz',
    width: 768,
    height: 1024,
    theme: 'dark',
    lang: 'uz',
    title: 'Takrorlash',
  },
  {
    name: '1440x900 light uz',
    width: 1440,
    height: 900,
    theme: 'light',
    lang: 'uz',
    title: 'Takrorlash',
  },
] as const;

test.describe('Flashcards Review Page & Study Session Visual/UX Verification', () => {
  for (const vp of viewports) {
    test(`renders DecksPage, tabs, deck list, and study session cleanly at ${vp.name}`, async ({
      page,
    }) => {
      test.setTimeout(45000);
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));

      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.addInitScript(
        ({ theme, lang, userId }) => {
          window.localStorage.setItem('kaiwa_theme', theme);
          window.localStorage.setItem('kaiwa_lang', lang);
          if (!window.sessionStorage.getItem('pw_flashcards_seeded')) {
            window.sessionStorage.setItem('pw_flashcards_seeded', '1');
            window.localStorage.setItem(
              `study_planner_subjects_cache_${userId}`,
              JSON.stringify([{ id: 'n5-vocab', name: 'JLPT N5', color: '#10b981', schedule: [] }]),
            );
            window.localStorage.setItem(
              `study_planner_flashcards_cache_${userId}`,
              JSON.stringify([
                {
                  id: 'fc-due-1',
                  subjectId: 'n5-vocab',
                  front: '水',
                  back: 'Suv',
                  interval: 1,
                  repetitions: 1,
                  easeFactor: 2.5,
                  nextReviewDate: '2020-01-01T00:00:00.000Z',
                },
              ]),
            );
          }
        },
        { theme: vp.theme, lang: vp.lang, userId: PREVIEW_USER_ID },
      );

      await page.goto('/flashcards?preview=true');
      await page.waitForLoadState('domcontentloaded');

      const heading = page.getByRole('heading', { level: 1, name: vp.title });
      await expect(heading).toBeVisible({ timeout: 25000 });
      expect(errors).toEqual([]);

      // Zero horizontal overflow
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow).toBe(false);

      // Tabs WAI-ARIA and touch target >= 44px
      const tabs = page.getByRole('tab');
      await expect(tabs).toHaveCount(4);
      for (let i = 0; i < 4; i++) {
        const box = await tabs.nth(i).boundingBox();
        expect(box).not.toBeNull();
        expect(box!.height).toBeGreaterThanOrEqual(44);
      }

      // Focus check on first tab (real visible outline or box-shadow)
      await tabs.first().focus();
      await expect(tabs.first()).toBeFocused();
      const focusVisual = await tabs.first().evaluate((el) => {
        const s = getComputedStyle(el);
        return {
          outlineStyle: s.outlineStyle,
          outlineWidth: parseFloat(s.outlineWidth || '0'),
          boxShadow: s.boxShadow,
        };
      });
      const hasVisibleFocus =
        (focusVisual.outlineStyle !== 'none' && focusVisual.outlineWidth > 0) ||
        (focusVisual.boxShadow !== 'none' && focusVisual.boxShadow !== '');
      expect(hasVisibleFocus).toBe(true);

      // Primary review CTA touch target >= 44px
      const summarySection = page.locator('section[aria-labelledby="review-summary-heading"]');
      const startBtn = summarySection.getByRole('button', {
        name: /Takrorlashni boshlash|Start review|復習を始める/,
      });
      await expect(startBtn).toBeVisible();
      const startBox = await startBtn.boundingBox();
      expect(startBox).not.toBeNull();
      expect(startBox!.height).toBeGreaterThanOrEqual(44);

      // Launch study session -> sets ?study=all
      await startBtn.click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect(page).toHaveURL(/study=all/);

      // Dialog horizontal overflow check
      const dialogOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(dialogOverflow).toBe(false);

      // Flip card with accessible button
      const flipBtn = dialog.getByRole('button', { pressed: false }).filter({
        hasText: /Javobni ko‘rsatish|Show answer|答えを見る/,
      });
      await flipBtn.click();

      // Verify all 4 rating buttons are visible and >= 44px tall
      const ratingButtons = dialog.locator('button').filter({
        hasText: /Again|Hard|Good|Easy|Qayta|Qiyin|Yaxshi|Oson|もう一度|難しい|普通|簡単/,
      });
      await expect(ratingButtons).toHaveCount(4);
      for (let i = 0; i < 4; i++) {
        const box = await ratingButtons.nth(i).boundingBox();
        expect(box).not.toBeNull();
        expect(box!.height).toBeGreaterThanOrEqual(44);
      }

      // Close session via Escape -> only study param removed
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      expect(page.url()).not.toContain('study=');
    });
  }

  test('supports typing mode, rating completion, finished state, and empty state on mobile', async ({
    page,
  }) => {
    test.setTimeout(45000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript((userId) => {
      window.localStorage.setItem('kaiwa_theme', 'dark');
      window.localStorage.setItem('kaiwa_lang', 'uz');
      if (!window.sessionStorage.getItem('pw_flashcards_flow_seeded')) {
        window.sessionStorage.setItem('pw_flashcards_flow_seeded', '1');
        window.localStorage.setItem(
          `study_planner_subjects_cache_${userId}`,
          JSON.stringify([{ id: 'n5-vocab', name: 'JLPT N5', color: '#10b981', schedule: [] }]),
        );
        window.localStorage.setItem(
          `study_planner_flashcards_cache_${userId}`,
          JSON.stringify([
            {
              id: 'fc-flow-1',
              subjectId: 'n5-vocab',
              front: '山',
              back: "Tog'",
              interval: 1,
              repetitions: 1,
              easeFactor: 2.5,
              nextReviewDate: '2020-01-01T00:00:00.000Z',
            },
          ]),
        );
      }
    }, PREVIEW_USER_ID);

    await page.goto('/flashcards?preview=true&tab=srs&lang=uz');
    await expect(page.getByRole('heading', { level: 1, name: 'Takrorlash' })).toBeVisible({
      timeout: 25000,
    });

    // Switch back to My Decks and start via summary CTA, verify browser Back/Forward
    await page.getByRole('tab', { name: /To‘plamlarim/ }).click();
    await expect(page).toHaveURL(/tab=my/);
    await page.goBack();
    await expect(page).toHaveURL(/tab=srs/);
    await page.goForward();
    await expect(page).toHaveURL(/tab=my/);

    await page.getByRole('button', { name: 'Takrorlashni boshlash' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    // Switch to Typing mode and submit with Enter
    await dialog.getByRole('radio', { name: 'Yozma' }).click();
    const input = dialog.getByLabel('Tarjimani yozing');
    await input.fill("Tog'");
    await input.press('Enter');

    // Comparison visible on back
    await expect(dialog.getByText('Sizning javobingiz:')).toBeVisible();

    // Complete with Good
    await dialog.getByRole('button', { name: /Yaxshi \(Good\)/ }).click();
    await expect(dialog.getByText("Mashg'ulot Yakunlandi!")).toBeVisible();

    // Close -> returns to tab=my, study removed
    await dialog.getByRole('button', { name: 'Tugatish' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(/tab=my/);
    expect(page.url()).not.toContain('study=');

    // Clear cards -> Empty state
    await page.evaluate((userId) => {
      window.localStorage.setItem(`study_planner_flashcards_cache_${userId}`, JSON.stringify([]));
      window.localStorage.setItem(`study_planner_subjects_cache_${userId}`, JSON.stringify([]));
    }, PREVIEW_USER_ID);
    await page.reload();
    await expect(page.getByText('Hali takrorlash uchun kartalar yo‘q')).toBeVisible({
      timeout: 25000,
    });
  });
});
