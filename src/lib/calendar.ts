// Fechas como texto AAAA-MM-DD, calculadas en UTC para que la zona horaria del equipo no las corra.
const DAY_MS = 24 * 60 * 60 * 1000;
const parse = (iso: string) => new Date(`${iso}T00:00:00Z`);
const toIso = (date: Date) => date.toISOString().slice(0, 10);

/** Días del mes (AAAA-MM), con un null por cada hueco antes del día 1. La semana empieza en lunes. */
export function monthDays(month: string): (string | null)[] {
  const first = `${month}-01`;
  const gaps = (parse(first).getUTCDay() + 6) % 7;
  const days: (string | null)[] = Array.from({ length: gaps }, () => null);
  for (let day = first; day.startsWith(month); day = addDays(day, 1)) days.push(day);
  return days;
}

export const addDays = (iso: string, days: number) => toIso(new Date(parse(iso).getTime() + days * DAY_MS));

/** Conserva el día, o usa el último del mes si es más corto. */
export function addMonths(iso: string, months: number): string {
  const date = parse(iso);
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months);
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, last));
  return toIso(date);
}

const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat('es-CO', { ...options, timeZone: 'UTC' });
  return (iso: string) => formatter.format(parse(iso));
};
/** "jueves, 4 de febrero" */
export const formatDay = format({ weekday: 'long', day: 'numeric', month: 'long' });
/** "febrero de 2027" */
export const formatMonth = format({ month: 'long', year: 'numeric' });
const withoutDot = (text: string) => text.replace('.', '');
/** "jue" */
export const formatShortWeekday = (iso: string) => withoutDot(shortWeekday(iso));
/** "feb" */
export const formatShortMonth = (iso: string) => withoutDot(shortMonth(iso));
const shortWeekday = format({ weekday: 'short' });
const shortMonth = format({ month: 'short' });
