import { expect, test } from '@playwright/test';

const viewports = [
  { name: 'mobile-360', width: 360, height: 740 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'desktop-1440', width: 1440, height: 900 },
] as const;

async function expectNoHorizontalOverflow(page: import('@playwright/test').Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(
    false,
  );
}

for (const viewport of viewports) {
  test(`exam setup fits and exposes accessible controls at ${viewport.name}`, async ({ page }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.addInitScript(() => window.localStorage.setItem('kaiwa_lang', 'uz'));
    await page.goto('/exams?level=N5&lang=uz');

    await expect(page.getByRole('heading', { level: 1, name: 'Imtihonlar' })).toBeVisible({
      timeout: 20000,
    });
    await expect(page.getByRole('heading', { level: 2, name: 'Sinovni sozlang' })).toBeVisible();
    await expectNoHorizontalOverflow(page);

    for (const level of ['N5', 'N4', 'N3', 'N2', 'N1']) {
      const box = await page.getByRole('button', { name: level, exact: true }).boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(43.5);
    }

    for (const mode of ['Imtihon', 'Mashq']) {
      const box = await page.getByRole('button', { name: mode, exact: true }).boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(43.5);
    }
  });
}

test('exam level selection stays in the canonical URL and practice can start', async ({ page }) => {
  test.setTimeout(60000);
  await page.goto('/exams?level=N5&lang=uz');
  await expect(page.getByRole('heading', { level: 1, name: 'Imtihonlar' })).toBeVisible({
    timeout: 20000,
  });

  await page.getByRole('button', { name: 'N3', exact: true }).click();
  await expect(page).toHaveURL(/level=N3/);
  await expect(page.getByRole('button', { name: 'N3', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await page.getByRole('button', { name: 'Mashq', exact: true }).click();
  const start = page.getByRole('button', { name: 'Boshlash', exact: true });
  await expect(start).toBeEnabled({ timeout: 20000 });
  await start.click();
  await expect(page.getByText(/JLPT N3 Full Simulation Exam/i)).toBeVisible({ timeout: 20000 });
  await expectNoHorizontalOverflow(page);
});
