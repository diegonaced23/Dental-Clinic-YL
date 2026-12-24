import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  fullyParallel: true,
  // Sin tarjeta gráfica, el implante 3D satura el procesador: con más navegadores hay fallos falsos.
  workers: 2,
  reporter: 'list',
  use: { baseURL: 'http://localhost:4329', trace: 'retain-on-failure',
    // El mapa de Google no se descarga en las pruebas.
    launchOptions: { args: ['--host-resolver-rules=MAP www.google.com 0.0.0.0'] },
    locale: 'es-CO', timezoneId: 'America/Bogota' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 850 } } }],
  webServer: [
    // --ignore-lock mantiene el servidor en primer plano, para que Playwright lo cierre al terminar.
    { command: 'pnpm exec astro preview --port 4329 --ignore-lock', url: 'http://localhost:4329', reuseExistingServer: false },
    { command: 'node tests/e2e/mock-resend.ts', url: 'http://localhost:4545/sent', reuseExistingServer: false },
  ],
});
