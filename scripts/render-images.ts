// Regenera src/assets/implant-fallback.png a partir de la escena 3D.
// Uso: pnpm build && pnpm preview, y en otra terminal: pnpm render-images
import { chromium } from '@playwright/test';

const url = process.argv[2] ?? 'http://localhost:4321';
const browser = await chromium.launch();

async function renderImplant() {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1700 } });
  await page.goto(url);
  await page.addStyleTag({
    content: `html, body, .implant, .stage { background: transparent !important }
      header, .copy, .tag { display: none !important }`,
  });
  await page.locator('[data-implant]').evaluate((el) => {
    const top = el.getBoundingClientRect().top + scrollY;
    scrollTo({ top: top + el.clientHeight - innerHeight, behavior: 'instant' });
  });
  await page.waitForSelector('[data-implant][data-state=live]');
  await page.waitForTimeout(3000); // lo que tarda el implante en terminar de armarse
  await page.screenshot({
    path: 'src/assets/implant-fallback.png',
    omitBackground: true,
    clip: { x: 670, y: 220, width: 640, height: 1320 },
  });
}

await renderImplant();
await browser.close();
