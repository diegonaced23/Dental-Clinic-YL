import { readFileSync } from 'node:fs';
import { siteContentSchema } from '../../src/lib/content-schema.ts';
import { findReleaseBlockers, visibleTestimonials } from '../../src/lib/release.ts';

// Las pruebas leen el contenido del sitio, para seguir sirviendo cuando cambien los datos.
const read = (name: string): unknown =>
  JSON.parse(readFileSync(new URL(`../../src/data/${name}.json`, import.meta.url), 'utf8'));

const content = siteContentSchema.parse({
  clinic: read('clinic'), team: read('team'), testimonials: read('testimonials'), photos: read('photos'),
});
export const { clinic, team } = content;
export const pending = findReleaseBlockers(content).length > 0;
export const testimonials = visibleTestimonials(content.testimonials);
