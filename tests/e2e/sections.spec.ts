import { expect, test } from '@playwright/test';
import { clinic, team, testimonials } from './content.ts';

test('el equipo se recorre con los botones', async ({ page }) => {
  test.skip(team.length < 2, 'Con una persona no hay botones');
  await page.goto('/');
  const region = page.getByRole('region', { name: 'Equipo' });
  await region.scrollIntoViewIfNeeded();
  await expect(region.getByText(`1 de ${team.length}`)).toBeVisible();
  await expect(region.getByRole('button', { name: 'Anterior' })).toBeDisabled();
  const next = region.getByRole('button', { name: 'Siguiente' });
  for (let i = 2; i <= team.length; i++) {
    await next.focus();
    await page.keyboard.press('Enter');
    await expect(region.getByText(`${i} de ${team.length}`)).toBeVisible();
  }
  await expect(next).toBeDisabled();
  await expect(region.getByRole('heading', { name: team.at(-1)!.name })).toBeInViewport();
});

test('los testimonios solo tienen botones si hay varios', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#pacientes blockquote')).toHaveCount(testimonials.length);
  await expect(page.locator('#pacientes').getByRole('button')).toHaveCount(testimonials.length > 1 ? 2 : 0);
});

test('la ubicación muestra la dirección y los enlaces', async ({ page }) => {
  await page.goto('/');
  const location = page.locator('#ubicacion');
  await expect(location).toContainText(clinic.address);
  await expect(location.getByRole('link', { name: 'Cómo llegar' })).toHaveAttribute('href', /google\.com\/maps\/dir/);
  await expect(location.getByRole('link', { name: 'Reseñas en Google' })).toHaveAttribute('href', clinic.mapsUrl);
  await location.scrollIntoViewIfNeeded();
  await expect(location.locator('iframe')).toHaveAttribute('src', clinic.mapEmbedUrl!);
});

test('la imagen para compartir existe', async ({ page }) => {
  await page.goto('/');
  const url = new URL((await page.locator('meta[property="og:image"]').getAttribute('content'))!);
  expect(url.pathname).toContain('/_astro/portada');
  const response = await page.request.get(url.pathname);
  expect(response.headers()['content-type']).toBe('image/jpeg');
});
