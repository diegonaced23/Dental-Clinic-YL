import { expect, test, type Page } from '@playwright/test';
import { clinic } from './content.ts';

const SUCCESS = 'Recibimos tu solicitud. El consultorio te escribirá por WhatsApp para confirmar la hora.';

async function fill(page: Page, name: string) {
  // Sin esperar el evento load: hay pruebas en las que Turnstile nunca termina de cargar.
  await page.goto('/#cita', { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Nombre').fill(name);
  await page.getByLabel('WhatsApp', { exact: true }).fill('300 123 4567');
  await page.getByRole('radio', { name: 'Implantes' }).check();
  await page.getByLabel(/^Autorizo/).check();
}
const submit = (page: Page) => page.getByRole('button', { name: 'Solicitar cita' });
async function mails(page: Page, name: string) {
  const all = (await (await page.request.get('http://localhost:4545/sent')).json()) as { subject: string; text: string }[];
  return all.filter((m) => m.subject.includes(name));
}

test('envía la solicitud y confirma', async ({ page }) => {
  await fill(page, 'Ana Correcta');
  await submit(page).click();
  await expect(page.getByRole('status')).toHaveText(SUCCESS, { timeout: 15_000 });
  const [mail, ...rest] = await mails(page, 'Ana Correcta');
  expect(rest).toHaveLength(0);
  expect(mail!.text).toContain('+573001234567');
  expect(mail!.text).toContain('https://wa.me/573001234567');
});

test('un doble clic envía un solo correo', async ({ page }) => {
  await fill(page, 'Luz Doble');
  let requests = 0;
  page.on('request', (r) => { if (r.url().includes('/_actions/')) requests++; });
  await submit(page).dblclick();
  await expect(page.getByRole('status')).toHaveText(SUCCESS, { timeout: 15_000 });
  expect(await mails(page, 'Luz Doble')).toHaveLength(1);
  expect(requests).toBe(1);
});

test('si se pierde la respuesta, reintentar no duplica el correo', async ({ page }) => {
  await fill(page, 'Mar Perdida');
  await page.route('**/_actions/**', async (route) => { await route.fetch(); await route.abort(); }, { times: 1 });
  await submit(page).click();
  await expect(page.locator('[data-form-error]')).toBeVisible({ timeout: 15_000 });
  await submit(page).click();
  await expect(page.getByRole('status')).toHaveText(SUCCESS, { timeout: 15_000 });
  expect(await mails(page, 'Mar Perdida')).toHaveLength(1);
});

test('sin los scripts no se puede enviar y se ofrece el teléfono', async ({ page }) => {
  await page.route('**/*.js', (route) => route.abort());
  await page.goto('/#cita');
  await expect(submit(page)).toBeDisabled();
  await page.getByLabel('Nombre').fill('Ana');
  await page.getByLabel('Nombre').press('Enter');
  expect(page.url()).not.toContain('name=');
  await expect(page.locator('#cita').getByRole('link', { name: clinic.phone }).first()).toBeVisible();
});

test('si Turnstile se queda cargando, el error aparece', async ({ page }) => {
  await page.route('https://challenges.cloudflare.com/**', () => {});
  await fill(page, 'Lenta');
  await submit(page).click();
  await expect(page.locator('[data-form-error]')).toBeVisible({ timeout: 16_000 });
  await expect(submit(page)).toBeEnabled();
});

test('si la Action no responde, el error aparece', async ({ page }) => {
  test.setTimeout(45_000);
  await page.route('**/_actions/**', () => {});
  await fill(page, 'Colgada');
  await submit(page).click();
  await expect(page.locator('[data-form-error]')).toBeVisible({ timeout: 35_000 });
});

test('espera a quien está resolviendo el reto de Turnstile', async ({ page }) => {
  await page.route('https://challenges.cloudflare.com/**', (route) => route.fulfill({
    contentType: 'text/javascript',
    body: `window.turnstile = { reset() {}, render(_, o) {
      setTimeout(() => o['before-interactive-callback'] && o['before-interactive-callback'](), 100);
      setTimeout(() => o.callback('XXXX.DUMMY.TOKEN.XXXX'), 15000); return 'w'; } };`,
  }));
  await fill(page, 'Paciente Reto');
  await submit(page).click();
  await expect(page.getByRole('status')).toHaveText(SUCCESS, { timeout: 22_000 });
});

test('si el correo falla no hay falso éxito, se conservan los datos y se puede reintentar', async ({ page }) => {
  await fill(page, 'Eva FALLA');
  const tokens: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/_actions/')) tokens.push(r.postDataJSON().token);
  });
  const alert = page.locator('[data-form-error]');
  await submit(page).click();
  await expect(alert).toContainText('No pudimos enviar tu solicitud', { timeout: 15_000 });
  await expect(alert).toContainText(clinic.phone);
  await expect(page.getByLabel('Nombre')).toHaveValue('Eva FALLA');
  await expect(page.getByRole('status')).toBeEmpty();
  await page.getByLabel('Nombre').fill('Eva Reintento');
  await submit(page).click();
  await expect(page.getByRole('status')).toHaveText(SUCCESS, { timeout: 15_000 });
  expect(tokens).toHaveLength(2);
  expect(tokens.every(Boolean)).toBe(true);
});

test('si se cae la red muestra el error', async ({ page }) => {
  await fill(page, 'Sin Red');
  await page.route('**/_actions/**', (route) => route.abort());
  await submit(page).click();
  await expect(page.locator('[data-form-error]')).toContainText('No pudimos enviar', { timeout: 15_000 });
});

test('si Turnstile no carga, ofrece el teléfono', async ({ page }) => {
  await page.route('https://challenges.cloudflare.com/**', (route) => route.abort());
  await fill(page, 'Bloqueada');
  await submit(page).click();
  await expect(page.locator('[data-form-error]')).toContainText(clinic.phone, { timeout: 15_000 });
});

test('señala cada error y enfoca el primero', async ({ page }) => {
  await page.goto('/#cita');
  await expect(page.getByLabel(/^Autorizo/)).not.toBeChecked();
  await submit(page).click();
  const name = page.getByLabel('Nombre');
  await expect(name).toBeFocused();
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  await expect(name).toHaveAccessibleDescription('Escribe tu nombre.');
  await expect(page.getByText('Elige un tratamiento.')).toBeVisible();
  await expect(page.getByText('Escribe un número de WhatsApp válido, por ejemplo 300 123 4567.')).toBeVisible();
  await expect(page.getByText('Necesitamos tu autorización para contactarte.')).toBeVisible();
  await name.fill('Ana');
  await expect(name).not.toHaveAttribute('aria-invalid', 'true');
});

test('la autorización enlaza a la política', async ({ page }) => {
  await page.goto('/#cita');
  await expect(page.locator('#cita').getByRole('link', { name: /política/ })).toHaveAttribute('href', '/privacidad');
});

for (const [section, value] of [['sonrisa', 'Diseño de sonrisa'], ['implantes', 'Implantes'], ['ortodoncia', 'Ortodoncia']] as const) {
  test(`el enlace de ${section} preselecciona el tratamiento`, async ({ page }) => {
    await page.goto('/');
    await page.locator(`a[data-treatment="${section}"]`).click();
    const option = page.getByRole('radio', { name: value });
    await expect(option).toBeChecked();
    await expect(option).toBeInViewport({ timeout: 20_000 });
  });
}
