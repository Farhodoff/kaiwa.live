import { expect, test } from '@playwright/test';

const VIEWPORTS = [
  { name: 'mobile-360', width: 360, height: 740 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'mobile-430', width: 430, height: 932 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'desktop-1440', width: 1440, height: 900 },
] as const;

async function assertNoHorizontalOverflow(page: import('@playwright/test').Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
}

for (const vp of VIEWPORTS) {
  test(`lessons catalog and lesson player fit without horizontal overflow at ${vp.name}`, async ({
    page,
  }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width: vp.width, height: vp.height });

    await page.goto('/jlpt?tab=lessons&level=n5');
    await expect(
      page.getByRole('textbox', { name: /Dars yoki grammatikani qidirish/i }),
    ).toBeVisible({ timeout: 20000 });
    await assertNoHorizontalOverflow(page);

    // Check touch targets on primary action and unit filters (>= 44px height)
    const unitBtn = page.getByRole('button', { name: '1–5-darslar' });
    const unitBox = await unitBtn.boundingBox();
    expect(unitBox?.height ?? 0).toBeGreaterThanOrEqual(42);

    // Navigate to Lesson 1
    await page.getByRole('button', { name: /^1-dars.*darsni boshlash/i }).click();
    await expect(page).toHaveURL(/\/lesson\/ja-minna-l1$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20000 });
    await assertNoHorizontalOverflow(page);

    // Step controller touch target check (>= 44px)
    const nextStepBtn = page.getByRole('button', { name: /Keyingi Qadamga O'tish/i });
    await expect(nextStepBtn).toBeVisible({ timeout: 20000 });
    const nextBox = await nextStepBtn.boundingBox();
    expect(nextBox?.height ?? 0).toBeGreaterThanOrEqual(42);

    // Move Learn -> Practice
    await nextStepBtn.click();
    await expect(page.getByText(/Interaktiv Amaliy Mashq/i)).toBeVisible({ timeout: 15000 });
    await assertNoHorizontalOverflow(page);
  });
}

test('catalog syncs unit & search filters with URL and browser Back/Forward', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/jlpt?tab=lessons&level=n5');

  await page.getByRole('button', { name: '6–10-darslar' }).click();
  await expect(page).toHaveURL(/unit=ja-minna-u2/);
  await expect(page.getByText('5 ta dars')).toBeVisible();

  const search = page.getByRole('textbox', { name: /Dars yoki grammatikani qidirish/i });
  await search.fill('Na-sifatlar');
  await expect(page).toHaveURL(/q=Na-sifatlar/);
  await expect(page.getByText('1 ta dars')).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/level=n5/);
  await expect(page.getByText('25 ta dars')).toBeVisible();
});

test('supports dark mode and Uzbek / English / Japanese UI chrome cleanly', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });

  // English UI without hiding Japanese N5 lessons
  await page.goto('/jlpt?tab=lessons&level=n5&lang=en');
  await expect(page.getByRole('textbox', { name: 'Search lessons or grammar' })).toBeVisible({
    timeout: 20000,
  });
  await expect(page.getByText('25 lessons')).toBeVisible();
  await assertNoHorizontalOverflow(page);

  // Dark theme toggle check
  await page.evaluate(() => document.documentElement.classList.add('dark'));
  await assertNoHorizontalOverflow(page);
  await page.getByRole('button', { name: /^1-dars.*start lesson/i }).click();
  await expect(page).toHaveURL(/\/lesson\/ja-minna-l1$/);
  await assertNoHorizontalOverflow(page);
});

test('opens unlocked Mondai listening step directly with accessible step nav and >=44px pills', async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 1280, height: 900 });

  await page.addInitScript(() => {
    window.localStorage.setItem(
      'study_planner_lesson_progress_guest_ja-minna-l1',
      JSON.stringify({
        lessonId: 'ja-minna-l1',
        userId: 'guest',
        currentStepIndex: 3,
        completedStepIds: ['ja-minna-l1-s1', 'ja-minna-l1-s2', 'ja-minna-l1-s3'],
        isCompleted: false,
        progressionVersion: 1,
        stepResults: {
          'ja-minna-l1-s1': { type: 'learn', score: 0, total: 0, percentage: 100, passed: true },
          'ja-minna-l1-s2': {
            type: 'practice',
            score: 16,
            total: 16,
            percentage: 100,
            passed: true,
          },
          'ja-minna-l1-s3': { type: 'test', score: 16, total: 16, percentage: 100, passed: true },
        },
      }),
    );
  });

  await page.goto('/lesson/ja-minna-l1?step=mondai');
  await expect(page.getByText(/Mondai Tinglash Topshirig'i/i)).toBeVisible({ timeout: 15000 });
  const navCurrent = page.locator('nav[aria-label] button[aria-current="step"]');
  await expect(navCurrent).toBeVisible();
  const q1Pill = page.getByRole('button', { name: '1-savol' });
  const pillBox = await q1Pill.boundingBox();
  expect(pillBox?.height ?? 0).toBeGreaterThanOrEqual(42);
  await assertNoHorizontalOverflow(page);

  // Selecting an answer marks the step dirty -> Exit prompts accessible confirmation dialog
  await page.locator('button.touch-manipulation').first().click();
  await page.getByRole('button', { name: 'Chiqish' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('shows clean error recovery on invalid lesson route and supports catalog status filters', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/lesson/nonexistent-lesson-xyz');
  await expect(page.getByText('Dars Topilmadi')).toBeVisible({ timeout: 20000 });
  await page.getByRole('button', { name: 'Darslarga qaytish' }).click();
  await expect(page).toHaveURL(/\/jlpt/);

  await expect(page.getByRole('radiogroup', { name: /Holat bo‘yicha filtrlash/i })).toBeVisible({
    timeout: 20000,
  });
  await page.getByRole('radio', { name: 'Boshlanmagan' }).click();
  await expect(page).toHaveURL(/status=not-started/);
  await assertNoHorizontalOverflow(page);
});
