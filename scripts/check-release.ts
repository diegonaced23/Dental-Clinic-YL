import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { siteContentSchema } from '../src/lib/content-schema.ts';
import { findEnvBlockers, findReleaseBlockers } from '../src/lib/release.ts';

const read = (name: string): unknown =>
  JSON.parse(readFileSync(new URL(`../src/data/${name}.json`, import.meta.url), 'utf8'));

const readEnv = (name: string) => {
  const file = new URL(`../${name}`, import.meta.url);
  return existsSync(file) ? parseEnv(readFileSync(file, 'utf8')) : {};
};

const blockers = findReleaseBlockers(
  siteContentSchema.parse({
    clinic: read('clinic'),
    team: read('team'),
    testimonials: read('testimonials'),
    photos: read('photos'),
  }),
);

blockers.push(...findEnvBlockers({ ...readEnv('.env'), ...readEnv('.secrets.production') }));

if (blockers.length > 0) {
  console.error(`No se puede publicar todavía. Pendientes:\n${blockers.map((b) => `  - ${b}`).join('\n')}`);
  process.exit(1);
}
console.log('El contenido está listo para publicar.');
