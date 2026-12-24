import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { pending } from './content.ts';

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).exclude('iframe').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  const severe = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(severe.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([]);
}

test.use({ contextOptions: { reducedMotion: 'reduce' } });

test('página principal', async ({ page }) => {
  await page.goto('/');
  await expectAccessible(page);
});
test('formulario con errores', async ({ page }) => {
  await page.goto('/#cita');
  await page.getByRole('button', { name: 'Solicitar cita' }).click();
  await expectAccessible(page);
});
test('menú del celular', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Abrir menú' }).click();
  await expectAccessible(page);
});
test('política de datos', async ({ page }) => {
  await page.goto('/privacidad');
  await expect(page.locator('h1')).toHaveText('Política de tratamiento de datos personales');
  await expect(page.locator('body')).toContainText('Ley 1581 de 2012');
  await expect(page.locator('body')).toContainText('YL Clínicas Odontológicas S.A.S.');
  await expectAccessible(page);
});
test('una dirección inexistente ofrece volver', async ({ page }) => {
  const response = await page.goto('/no-existe');
  expect(response!.status()).toBe(404);
  await expect(page.getByRole('link', { name: 'Volver al inicio' })).toBeVisible();
});
test('solo se indexa cuando no quedan datos de muestra', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('meta[name=robots][content=noindex]')).toHaveCount(pending ? 1 : 0);
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(pending ? 0 : 1);
});
test('se recorre con el teclado hasta el formulario', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Saltar al contenido' })).toBeFocused();
  const reached: string[] = [];
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    reached.push(await page.evaluate(() => (document.activeElement as HTMLInputElement).name || document.activeElement!.textContent!.trim()));
  }
  expect(reached).toEqual(expect.arrayContaining(['Consulta por implantes', 'Cómo llegar', 'name', 'consent', 'Solicitar cita']));
  expect(reached).not.toContain('website');
});
