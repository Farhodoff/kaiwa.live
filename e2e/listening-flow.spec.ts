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
  test(`listening setup and sync practice fit at ${viewport.name}`, async ({ page }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.addInitScript(() => window.localStorage.setItem('kaiwa_lang', 'uz'));

    await page.goto('/jlpt?tab=listening&level=N5&lang=uz');
    await expect(page.getByRole('heading', { level: 2, name: 'Tinglab tushunish' })).toBeVisible({
      timeout: 20000,
    });
    await expectNoHorizontalOverflow(page);

    const levelButtons = ['N5', 'N4', 'N3', 'N2', 'N1'];
    const levelSetup = page.locator('section');
    for (const level of levelButtons) {
      const box = await levelSetup.getByRole('button', { name: level, exact: true }).boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(43.5);
    }

    await page.getByRole('button', { name: /Audio Sync va Shadowing/i }).click();
    await page.getByRole('button', { name: 'Tinglashni boshlash' }).click();

    await expect(page.getByText(/Savol 1 \/ /i)).toBeVisible({ timeout: 20000 });
    await expect(page.getByText(/Sinxron Subtitrlar/i)).toBeVisible();
    await expect(page.getByText('30:00')).toHaveCount(0);
    await expectNoHorizontalOverflow(page);

    const speedButton = page.getByRole('button', { name: '1.5x' });
    const speedBox = await speedButton.boundingBox();
    expect(speedBox?.height ?? 0).toBeGreaterThanOrEqual(43.5);
    expect(speedBox?.width ?? 0).toBeGreaterThanOrEqual(43.5);
  });
}

test('listening level selection stays in the canonical JLPT route', async ({ page }) => {
  await page.goto('/jlpt?tab=listening&level=N5&lang=uz');
  await expect(page.getByRole('heading', { level: 2, name: 'Tinglab tushunish' })).toBeVisible({
    timeout: 20000,
  });

  const levelSetup = page.locator('section');
  await levelSetup.getByRole('button', { name: 'N3', exact: true }).click();
  await expect(page).toHaveURL(/\/jlpt\?tab=listening&level=N3/);
  await expect(levelSetup.getByRole('button', { name: 'N3', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});
