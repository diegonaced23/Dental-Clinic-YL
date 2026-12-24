import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-13T15:00:00Z') });
  await page.goto('/#cita');
});
const dateField = (page: Page) => page.getByRole('button', { name: 'Ver calendario' });
const calendar = (page: Page) => page.getByRole('dialog', { name: 'Elige una fecha' });

test('Otro abre un campo obligatorio y al cambiar se oculta', async ({ page }) => {
  const other = page.getByLabel('¿Cuál tratamiento?');
  await expect(other).toBeHidden();
  await page.getByRole('radio', { name: 'Otro' }).check();
  await expect(other).toBeVisible();
  await page.getByLabel('Nombre').fill('Ana');
  await page.getByLabel('WhatsApp', { exact: true }).fill('3001234567');
  await page.getByLabel(/^Autorizo/).check();
  await page.getByRole('button', { name: 'Solicitar cita' }).click();
  await expect(other).toBeFocused();
  await expect(other).toHaveAccessibleDescription('Cuéntanos qué tratamiento buscas.');
  await page.getByRole('radio', { name: 'Ortodoncia' }).check();
  await expect(other).toBeHidden();
});

test('elige fecha con el mouse; el pasado no se puede elegir', async ({ page }) => {
  await dateField(page).click();
  await expect(calendar(page)).toContainText('enero de 2027');
  await expect(calendar(page).getByRole('button', { name: 'martes, 12 de enero' })).toBeDisabled();
  await expect(calendar(page).getByRole('button', { name: 'Mes anterior' })).toBeDisabled();
  await calendar(page).getByRole('button', { name: 'Mes siguiente' }).click();
  await calendar(page).getByRole('button', { name: 'jueves, 4 de febrero' }).click();
  await expect(calendar(page)).toBeHidden();
  await expect(dateField(page)).toBeFocused();
  await expect(page.getByRole('radio', { name: 'jueves, 4 de febrero' })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'jueves, 4 de febrero' })).toBeInViewport();
  await expect(page.locator('input[name=date]')).toHaveValue('2027-02-04');
  await dateField(page).click();
  await calendar(page).getByRole('button', { name: 'Cualquier día' }).click();
  await expect(page.locator('input[name=date]')).toHaveValue('');
  await expect(page.getByRole('radio', { name: 'Cualquier día' })).toBeChecked();
});

test('la tira de días empieza hoy y se recorre con las flechas', async ({ page }) => {
  const any = page.getByRole('radio', { name: 'Cualquier día' });
  await expect(any).toBeChecked();
  await any.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'miércoles, 13 de enero' })).toBeChecked();
  await expect(page.locator('input[name=date]')).toHaveValue('2027-01-13');
  await page.getByRole('radio', { name: 'viernes, 15 de enero' }).check();
  await expect(page.locator('input[name=date]')).toHaveValue('2027-01-15');
  await expect(page.locator('[data-say]')).toContainText('el viernes 15 de enero');
});

test('la escena cambia con el tratamiento', async ({ page }) => {
  const shown = page.locator('#cita [data-scene].on');
  await expect(shown).toHaveAttribute('data-scene', 'portada');
  for (const [name, scene] of [['Implantes', 'implantes'], ['Ortodoncia', 'ortodoncia'], ['Diseño de sonrisa', 'sonrisa'], ['Otro', 'portada']] as const) {
    await page.getByRole('radio', { name }).check();
    await expect(shown).toHaveCount(1);
    await expect(shown).toHaveAttribute('data-scene', scene);
  }
});

test('el calendario se maneja con el teclado', async ({ page }) => {
  await dateField(page).press('Enter');
  await expect(calendar(page).getByRole('button', { name: 'miércoles, 13 de enero' })).toBeFocused();
  await page.keyboard.press('ArrowLeft'); // hoy es el primer día posible
  await expect(calendar(page).getByRole('button', { name: 'miércoles, 13 de enero' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('PageDown');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.locator('input[name=date]')).toHaveValue('2027-02-22'); // salta el domingo 21
  await dateField(page).press('Enter');
  await page.keyboard.press('Escape');
  await expect(calendar(page)).toBeHidden();
  await expect(dateField(page)).toBeFocused();
});

test('la frase refleja lo elegido y el correo lo incluye', async ({ page }) => {
  const summary = page.locator('[data-say]');
  await expect(summary).toHaveText('Elige lo que buscas y te escribimos por WhatsApp para confirmar la hora.');
  await page.getByLabel('Nombre').fill('Sol Completa');
  await page.getByLabel('WhatsApp', { exact: true }).fill('3001234567');
  await page.getByLabel('WhatsApp', { exact: true }).blur();
  await expect(page.getByLabel('WhatsApp', { exact: true })).toHaveValue('300 123 4567');
  await page.getByRole('radio', { name: 'Otro' }).check();
  await page.getByLabel('¿Cuál tratamiento?').fill('blanqueamiento');
  await page.getByRole('radio', { name: 'Tarde' }).check();
  await page.getByLabel(/^Cuéntanos más/).fill('Prefiero que me llamen');
  await expect(summary).toHaveText('Sol, buscamos un espacio para ti en la tarde. Te escribimos por WhatsApp para confirmar.');
  await page.getByLabel(/^Autorizo/).check();
  await page.clock.setSystemTime(new Date());
  await page.getByRole('button', { name: 'Solicitar cita' }).click();
  await expect(page.getByRole('status')).toContainText('Recibimos tu solicitud', { timeout: 15_000 });
  const sent = (await (await page.request.get('http://localhost:4545/sent')).json()) as { subject: string; text: string }[];
  const mail = sent.find((m) => m.subject.includes('Sol Completa'))!;
  expect(mail.subject).toContain('Otro (blanqueamiento)');
  expect(mail.text).toContain('Comentario: Prefiero que me llamen');
  expect(mail.text).toContain('Horario: Tarde');
});

for (const width of [320, 390, 1440]) {
  test(`el calendario abierto cabe a ${width} px y es accesible`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.getByRole('radio', { name: 'Otro' }).check();
    await dateField(page).click();
    await expect(calendar(page)).toBeVisible();
    const box = (await calendar(page).boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    const { violations } = await new AxeBuilder({ page }).include('#cita').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([]);
  });
}

test('en el celular nada tapa el calendario', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await dateField(page).click();
  await calendar(page).getByRole('button', { name: 'Mes siguiente' }).click({ timeout: 4000 });
  await calendar(page).getByRole('button', { name: 'lunes, 15 de febrero' }).click({ timeout: 4000 });
  await expect(page.locator('input[name=date]')).toHaveValue('2027-02-15');
});

test('no deja elegir domingos ni sábados en la tarde', async ({ page }) => {
  const saturday = page.getByRole('radio', { name: 'sábado, 16 de enero' });
  const afternoon = page.getByRole('radio', { name: 'Tarde' });
  await expect(page.getByRole('radio', { name: 'domingo, 17 de enero, cerrado' })).toBeDisabled();
  await dateField(page).click();
  await expect(calendar(page).getByRole('button', { name: 'domingo, 17 de enero, cerrado' })).toBeDisabled();
  await page.keyboard.press('Escape');
  await afternoon.check();
  await saturday.check();
  await expect(afternoon).toBeDisabled();
  await expect(page.getByRole('radio', { name: 'Mañana' })).toBeChecked();
  await expect(page.getByText('Ese día solo hay atención en la mañana.')).toBeVisible();
  await expect(page.locator('[data-say]')).toContainText('el sábado 16 de enero, en la mañana');
  await page.getByRole('radio', { name: 'viernes, 15 de enero' }).check();
  await expect(afternoon).toBeEnabled();
  await expect(page.getByText('Ese día solo hay atención en la mañana.')).toBeHidden();
});

test('no deja elegir festivos', async ({ page }) => {
  await dateField(page).click();
  await calendar(page).getByRole('button', { name: 'Mes siguiente' }).click();
  await calendar(page).getByRole('button', { name: 'Mes siguiente' }).click();
  await expect(calendar(page).getByRole('button', { name: 'lunes, 22 de marzo, cerrado' })).toBeDisabled(); // San José
  await expect(calendar(page).getByRole('button', { name: 'viernes, 26 de marzo, cerrado' })).toBeDisabled(); // Viernes Santo
  await expect(calendar(page).getByRole('button', { name: 'martes, 23 de marzo' })).toBeEnabled();
});
