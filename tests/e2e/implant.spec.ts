import { expect, test, type Page } from '@playwright/test';

const section = (page: Page) => page.locator('[data-implant]');
const goTo = (page: Page, where: 'start' | 'end') =>
  section(page).evaluate((el, w) => {
    const top = el.getBoundingClientRect().top + scrollY;
    scrollTo({ top: w === 'start' ? top : top + el.clientHeight - innerHeight, behavior: 'instant' });
  }, where);

test('Three.js se descarga solo al acercarse y el implante se arma', async ({ page }) => {
  const scripts: string[] = [];
  page.on('response', (r) => { if (r.url().endsWith('.js')) scripts.push(r.url()); });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  const before = scripts.length;
  await expect(section(page)).toHaveAttribute('data-state', 'waiting');
  await goTo(page, 'start');
  await expect(section(page)).toHaveAttribute('data-state', 'live', { timeout: 15_000 });
  expect(scripts.length).toBeGreaterThan(before);
  await expect(page.locator('[data-tag]').first()).toHaveCSS('opacity', '1');
  await goTo(page, 'end');
  await expect(page.locator('[data-tag]').first()).toHaveCSS('opacity', '0', { timeout: 10_000 });
  await expect(section(page).getByRole('heading')).toBeInViewport();
});

const expectStatic = async (page: Page) => {
  await goTo(page, 'start');
  await expect(section(page)).toHaveAttribute('data-state', 'static');
  await expect(section(page).locator('img')).toBeVisible();
  await expect(section(page).locator('canvas')).toBeHidden();
  for (const tag of ['Corona', 'Pilar', 'Implante']) {
    await expect(section(page).locator('[data-tag]', { hasText: tag }).first()).toBeVisible();
  }
  expect(await section(page).evaluate((el) => el.clientHeight / innerHeight)).toBeLessThan(1.5);
};

test('sin WebGL muestra la imagen con etiquetas', async ({ page }) => {
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await page.goto('/');
  await expectStatic(page);
});

test('con movimiento reducido no hay sección fija', async ({ browser }) => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expectStatic(page);
  await page.close();
});

test('si la escena no descarga, queda la imagen', async ({ page }) => {
  await page.route('**/_astro/scene*.js', (route) => route.abort());
  await page.goto('/');
  await goTo(page, 'start');
  await expect(section(page)).toHaveAttribute('data-state', 'static', { timeout: 15_000 });
  await expectStatic(page);
});
