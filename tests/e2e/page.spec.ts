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
  await expect(page.locator('#equipo h2')).toBeInViewport({ timeout: 20_000 });
});

test('el botón de WhatsApp acompaña la página y cede el lugar al formulario', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/');
  const button = page.locator('[data-whatsapp-button]');
  await expect(button).toBeVisible();
  await expect(button).toHaveAccessibleName('Escríbenos por WhatsApp');
  const number = clinic.whatsapp?.replace(/\D/g, '') ?? '';
  await expect(button).toHaveAttribute('href', new RegExp(`^https://wa\\.me/${number}\\?text=Hola`));
  const [a, b] = [await button.boundingBox(), await page.locator('#inicio a[href="#cita"]').boundingBox()];
  expect(a!.x).toBeGreaterThanOrEqual(b!.x + b!.width); // no tapa el botón de la portada
  await page.evaluate(() => document.querySelector('#cita')!.scrollIntoView({ behavior: 'instant' }));
  await expect(button).toBeHidden();
  await expect(page.locator('#cita').getByRole('link', { name: 'Escríbenos por WhatsApp' })).toBeVisible();
});

test('al bajar, los títulos pasan al centro del borde derecho sin tapar el contenido', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Principal' });
  expect((await nav.boundingBox())!.y).toBeLessThan(120);
  for (const id of ['tratamientos', 'equipo', 'ubicacion', 'cita']) {
    await page.evaluate((s) => document.getElementById(s)!.scrollIntoView({ behavior: 'instant' }), id);
    await expect(nav.locator('[aria-current]')).toHaveCount(id === 'cita' ? 0 : 1);
    if (id !== 'cita') await expect(nav.locator('[aria-current]')).toHaveAttribute('href', `#${id}`);
    const box = (await nav.boundingBox())!;
    expect(Math.abs(box.y + box.height / 2 - 425)).toBeLessThan(40);
    expect(box.x + box.width).toBeLessThanOrEqual(1440);
    expect(box.x).toBeGreaterThanOrEqual(1440 * (1 - 0.036)); // cabe en el margen de la página
  }
  await nav.getByRole('link', { name: 'Equipo' }).click();
  await expect(page.locator('#equipo h2')).toBeInViewport({ timeout: 20_000 });
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await expect.poll(async () => (await nav.boundingBox())!.y).toBeLessThan(120);
});

test('en el celular el botón del menú sigue visible al bajar', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.evaluate(() => document.querySelector('#equipo')!.scrollIntoView({ behavior: 'instant' }));
  const open = page.getByRole('button', { name: 'Abrir menú' });
  await expect(open).toBeInViewport();
  await open.click();
  await expect(page.getByRole('dialog', { name: 'Menú' })).toBeVisible();
});

test('Instagram está a un toque en la barra, el formulario y el pie', async ({ page }) => {
  const url = clinic.social.find(({ label }) => label === 'Instagram')!.url;
  await page.goto('/');
  for (const place of ['nav[aria-label=Principal]', '#cita', 'footer']) {
    await expect(page.locator(place).getByRole('link', { name: /Instagram/ })).toHaveAttribute('href', url);
  }
  await page.evaluate(() => document.querySelector('#equipo')!.scrollIntoView({ behavior: 'instant' }));
  await expect(page.locator('nav[aria-label=Principal]').getByRole('link', { name: /Instagram/ })).toBeInViewport();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Abrir menú' }).click();
  await expect(page.getByRole('dialog').getByRole('link', { name: /Instagram/ })).toBeVisible();
});
