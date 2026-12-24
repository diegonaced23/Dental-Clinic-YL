import type { ImageMetadata } from 'astro';
import clinic from '../data/clinic.json';
import photos from '../data/photos.json';
import team from '../data/team.json';
import testimonials from '../data/testimonials.json';
import { siteContentSchema, type Photo } from './content-schema.ts';

export const content = siteContentSchema.parse({ clinic, team, testimonials, photos });

const files = import.meta.glob<{ default: ImageMetadata }>('../assets/photos/*', { eager: true });

export function photo(id: string): Photo & { src: ImageMetadata } {
  const entry = content.photos.find((p) => p.id === id);
  if (!entry) throw new Error(`No existe la foto "${id}" en src/data/photos.json`);
  const file = files[`../assets/photos/${entry.file}`];
  if (!file) throw new Error(`Falta el archivo src/assets/photos/${entry.file}`);
  return { ...entry, src: file.default };
}
