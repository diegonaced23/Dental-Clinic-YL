import { expect, test } from '@playwright/test';
import { clinic, testimonials } from './content.ts';

test('tiene un solo h1 y los tratamientos en el orden aprobado', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('h1')).toHaveText(/Diseñamos\s+la sonrisa\s+que imaginas/);
  const titles = (await page.locator('main h2').allInnerTexts()).map((t) => t.replace(/\s+/g, ' '));
  expect(titles).toEqual([
    'Diseño de sonrisa', 'Un diente nuevo, desde la raíz', 'Ortodoncia a tu ritmo',
    'Las manos detrás de tu sonrisa', ...(testimonials.length ? ['Lo que cuentan nuestros pacientes'] : []), 'Ven a conocernos', 'Agenda tu valoración',
  ]);
});

test('la frase se enciende con el scroll', async ({ page }) => {
  await page.goto('/');
  const last = page.locator('[data-reveal-words] span').last();
  await expect(last).toHaveClass(/dim/);
  await page.locator('#tratamientos').scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 500);
  await expect(last).not.toHaveClass(/dim/);
});

test('con movimiento reducido todo está visible', async ({ browser }) => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('[data-reveal-words] .dim')).toHaveCount(0);
  await page.close();
});

test('sin JavaScript se lee el contenido y se ofrece el teléfono', async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.goto('/');
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('[data-reveal-words] .dim')).toHaveCount(0);
  await expect(page.locator('#cita')).toContainText(clinic.phone);
  await page.close();
});

for (const width of [320, 390, 768, 1440]) {
  test(`sin desplazamiento horizontal a ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto('/');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  });
}

test('el menú del celular abre, cierra con Escape y navega', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const open = page.getByRole('button', { name: 'Abrir menú' });
  await open.click();
  const menu = page.getByRole('dialog', { name: 'Menú' });
  await expect(menu).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(open).toBeFocused();
  await open.click();
  await menu.getByRole('link', { name: 'Equipo' }).click();
  await expect(menu).toBeHidden();
  await expect(page.locator('#equipo h2')).toBeInViewport({ timeout: 10_000 });
});

test('el botón de WhatsApp aparece solo si hay número', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('a[href*="wa.me"]')).toHaveCount(clinic.whatsapp ? 1 : 0);
});
