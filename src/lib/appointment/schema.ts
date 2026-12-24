import { z } from 'astro/zod';
import { openSlots, slotNote, type Hours } from '../opening.ts';

export const TREATMENTS = {
  sonrisa: 'Diseño de sonrisa',
  implantes: 'Implantes',
  ortodoncia: 'Ortodoncia',
  otro: 'Otro',
} as const;

export const SLOTS = { manana: 'Mañana', tarde: 'Tarde', cualquiera: 'Cualquiera' } as const;

// Incluye guiones tipográficos y marcas invisibles que llegan al pegar desde los contactos.
const SEPARATORS = /[\s().\-\u2010-\u2015\u200b-\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/g;
const COLOMBIAN_MOBILE = /^(?:57)?(3\d{9})$/;

/** Devuelve el número en formato internacional, o null si no sirve para WhatsApp. */
export function normalizePhone(raw: string): string | null {
  const compact = raw.replace(SEPARATORS, '');
  if (!/^\+?\d+$/.test(compact)) return null;
  // "+300 123 4567" puede ser un celular sin el 57 o un número de otro país: es mejor preguntar.
  if (/^\+3\d{9}$/.test(compact)) return null;
  const digits = compact.replace('+', '');
  const mobile = COLOMBIAN_MOBILE.exec(digits);
  if (mobile) return `+57${mobile[1]}`;
  const isForeign = compact.startsWith('+') && !digits.startsWith('57') && /^[1-9]\d{7,14}$/.test(digits);
  return isForeign ? `+${digits}` : null;
}

/** Fecha de hoy en Colombia, como AAAA-MM-DD. */
export function todayInBogota(now: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(now);
}

function isRealDate(value: string): boolean {
  const date = new Date(`${value}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

const keys = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];

/** Largo máximo del comentario. */
export const NOTES_MAX = 600;

export function appointmentSchema(now: () => Date, hours: Hours[] = []) {
  return z.object({
    name: z.string().trim().min(2, 'Escribe tu nombre.').max(80, 'Escribe un nombre más corto.'),
    phone: z.string().transform((raw, ctx) => {
      const phone = normalizePhone(raw);
      if (phone) return phone;
      ctx.addIssue({ code: 'custom', message: 'Escribe un número de WhatsApp válido, por ejemplo 300 123 4567.' });
      return z.NEVER;
    }),
    treatment: z.enum(keys(TREATMENTS), 'Elige un tratamiento.'),
    /** Solo cuenta cuando treatment es "otro". */
    otherTreatment: z.string().trim().max(80, 'Escríbelo más corto.').optional(),
    date: z
      .string()
      .transform((value) => value || undefined)
      .refine((value) => !value || (isRealDate(value) && value >= todayInBogota(now())), 'Elige una fecha a partir de hoy.')
      .optional(),
    slot: z.enum(keys(SLOTS), 'Elige un horario.'),
    notes: z.string().trim().max(NOTES_MAX, 'Escribe un mensaje más corto.').optional(),
    consent: z.literal(true, 'Necesitamos tu autorización para contactarte.'),
    /** Campo trampa: invisible para las personas. */
    website: z.string(),
    token: z.string().max(2048),
    requestId: z.uuid(),
    requestedAt: z.iso.datetime(),
  }).refine((input) => input.treatment !== 'otro' || Boolean(input.otherTreatment?.trim()), {
    path: ['otherTreatment'],
    error: 'Cuéntanos qué tratamiento buscas.',
    when: () => true, // se revisa aunque haya errores en otros campos
  }).check((ctx) => {
    const { date, slot } = ctx.value;
    if (!date || !isRealDate(date) || date < todayInBogota(now())) return;
    const open = openSlots(hours, date, now());
    if (open.length === 0) {
      ctx.issues.push({ code: 'custom', path: ['date'], message: 'Ese día no hay atención. Elige otro.', input: date });
    } else if (slot !== 'cualquiera' && !open.includes(slot)) {
      ctx.issues.push({ code: 'custom', path: ['slot'], message: slotNote(open[0]!), input: slot });
    }
  });
}

export type AppointmentInput = z.output<ReturnType<typeof appointmentSchema>>;
