import type { SiteContent, Testimonial } from './content-schema.ts';

export type { SiteContent };

const MAX_TEAM = 8;

/** Rutas de los textos que aún tienen corchetes, como "clinic.address". */
function findPlaceholders(value: unknown, path: string): string[] {
  if (typeof value === 'string') return value.includes('[') ? [path] : [];
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([key, child]) => findPlaceholders(child, `${path}.${key}`));
}

/** Lista, en español, lo que impide publicar. Vacía significa que el contenido está listo. */
export function findReleaseBlockers({ clinic, team, testimonials, photos }: SiteContent): string[] {
  const blockers: string[] = [];
  if (clinic.provisional) {
    blockers.push('clinic: faltan los datos reales del consultorio.');
  } else {
    const placeholders = findPlaceholders(clinic, 'clinic');
    for (const path of placeholders) blockers.push(`${path}: todavía tiene un texto de muestra.`);
    const check = (field: 'phone' | 'whatsapp' | 'email' | 'mapsUrl' | 'policyVersion', valid: boolean, problem: string) => {
      if (!valid && !placeholders.includes(`clinic.${field}`)) blockers.push(`clinic.${field}: ${problem}`);
    };
    check('phone', /^\+?[\d\s().-]{7,20}$/.test(clinic.phone), 'no es un teléfono válido.');
    check('whatsapp', /^57\d{10}$/.test(clinic.whatsapp ?? ''), 'debe tener el indicativo y sin espacios, por ejemplo 573001234567.');
    check('email', /^\S+@\S+\.\S+$/.test(clinic.email), 'no es un correo válido.');
    check('mapsUrl', /^https:\/\/.+/.test(clinic.mapsUrl) && !/\/maps\/?$/.test(clinic.mapsUrl), 'falta el enlace a la ficha del consultorio.');
    check('policyVersion', !['', 'borrador'].includes(clinic.policyVersion.trim()), 'falta la versión aprobada.');
  }
  if (!clinic.policyReviewed) blockers.push('clinic.policyReviewed: falta revisar la política de datos personales.');

  if (team.length === 0 || team.length > MAX_TEAM) {
    blockers.push(`team: debe tener entre 1 y ${MAX_TEAM} personas (tiene ${team.length}).`);
  }
  for (const { id, provisional } of team) {
    if (provisional) blockers.push(`team "${id}": los datos son provisionales.`);
  }
  for (const { id, provisional, authorized } of testimonials) {
    if (provisional) blockers.push(`testimonio "${id}": el texto es provisional.`);
    else if (!authorized) blockers.push(`testimonio "${id}": falta la autorización del paciente.`);
  }

  team.forEach((member, i) => {
    if (!member.provisional) blockers.push(...findPlaceholders(member, `team.${i}`).map((path) => `${path}: todavía tiene un texto de muestra.`));
  });
  testimonials.forEach((testimonial, i) => {
    if (!testimonial.provisional) blockers.push(...findPlaceholders(testimonial, `testimonials.${i}`).map((path) => `${path}: todavía tiene un texto de muestra.`));
  });

  const teamPhotos = new Set(team.map((m) => m.photoId));
  for (const { id, status } of photos) {
    if (status === 'provisional') blockers.push(`foto "${id}": es provisional.`);
    else if (status === 'banco' && teamPhotos.has(id)) {
      blockers.push(`foto "${id}": el equipo solo puede usar fotos propias.`);
    }
  }
  return blockers;
}

/** Los de muestra se ven mientras se construye; `findReleaseBlockers` impide publicarlos. */
export function visibleTestimonials(list: Testimonial[]): Testimonial[] {
  return list.filter((t) => t.authorized || t.provisional);
}

const ENV_RULES: Record<string, (value: string) => boolean> = {
  SITE_URL: (v) => v.startsWith('https://'),
  // Las claves de prueba de Turnstile empiezan por 1x, 2x o 3x y no protegen el formulario.
  TURNSTILE_SITE_KEY: (v) => v.startsWith('0x'),
  TURNSTILE_SECRET_KEY: (v) => v.startsWith('0x'),
  RESEND_API_KEY: (v) => v.startsWith('re_'),
  RESEND_API_URL: (v) => v === 'https://api.resend.com/emails',
  EMAIL_FROM: (v) => v.includes('@') && !v.includes('@ejemplo.com'),
  CLINIC_EMAIL_TO: (v) => v.includes('@') && !v.endsWith('@ejemplo.com'),
};

/** Revisa la configuración de producción. Nunca incluye los valores en el mensaje. */
export function findEnvBlockers(env: Record<string, string | undefined>): string[] {
  return Object.entries(ENV_RULES)
    .filter(([name, isValid]) => !isValid(env[name] ?? ''))
    .map(([name]) => `configuración ${name}: falta o es de prueba.`);
}
