import { isHoliday } from './holidays.ts';

export type OpenSlot = 'manana' | 'tarde';
/** Horario en el formato de Schema.org: "Mo-Fr 08:00-17:30". */
export type Hours = { schema?: string };

const WEEK = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
export const HOURS_FORMAT = /^(Mo|Tu|We|Th|Fr|Sa|Su)(?:-(Mo|Tu|We|Th|Fr|Sa|Su))? (\d{2}:\d{2})-(\d{2}:\d{2})$/;
const NOON = '12:00';

const bogota = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Bogota', dateStyle: 'short', timeStyle: 'short', hourCycle: 'h23',
});

function includesDay(from: string, to: string, day: number): boolean {
  const [start, end] = [WEEK.indexOf(from), WEEK.indexOf(to)];
  return start <= end ? day >= start && day <= end : day >= start || day <= end;
}

/**
 * Jornadas con atención en una fecha (AAAA-MM-DD). Si es hoy, solo las que no han terminado.
 * Los festivos de Colombia están cerrados. Sin horarios definidos, todo está abierto.
 */
export function openSlots(hours: Hours[], day: string, now: Date): OpenSlot[] {
  const ranges = hours.map(({ schema }) => HOURS_FORMAT.exec(schema ?? '')).filter((match) => match !== null);
  if (ranges.length === 0) return ['manana', 'tarde'];
  if (isHoliday(day)) return [];

  const [today, time] = bogota.format(now).split(', ') as [string, string];
  const since = day === today ? time : '00:00';
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
  const slots = new Set<OpenSlot>();
  for (const [, from, to, opens, closes] of ranges) {
    if (!includesDay(from!, to ?? from!, weekday)) continue;
    if (opens! < NOON && since < (closes! < NOON ? closes! : NOON)) slots.add('manana');
    if (closes! > NOON && since < closes!) slots.add('tarde');
  }
  return (['manana', 'tarde'] as const).filter((slot) => slots.has(slot));
}

export const slotNote = (slot: OpenSlot) => `Ese día solo hay atención en la ${slot === 'manana' ? 'mañana' : 'tarde'}.`;
