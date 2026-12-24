import { addDays } from './calendar.ts';

const FIXED = ['01-01', '05-01', '07-20', '08-07', '12-08', '12-25'];
/** Ley 51 de 1983: si no caen en lunes, pasan al lunes siguiente. El 9 de julio lo agregó la Ley 2578 de 2026. */
const MOVED = ['01-06', '03-19', '06-29', '07-09', '08-15', '10-12', '11-01', '11-11'];
/** Días desde el Domingo de Pascua: Jueves y Viernes Santo, Ascensión, Corpus Christi y Sagrado Corazón. */
const FROM_EASTER = [-3, -2, 43, 64, 71];

/** Domingo de Pascua, por el algoritmo gregoriano de Meeus. */
function easter(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const e = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - d - (c % 4)) % 7;
  const f = d + e - 7 * Math.floor((a + 11 * d + 22 * e) / 451) + 114;
  return `${year}-${String(Math.floor(f / 31)).padStart(2, '0')}-${String((f % 31) + 1).padStart(2, '0')}`;
}

const nextMonday = (day: string) => addDays(day, (8 - new Date(`${day}T00:00:00Z`).getUTCDay()) % 7);

/** Festivos de Colombia en un año, como AAAA-MM-DD. */
export function colombianHolidays(year: number): Set<string> {
  const sunday = easter(year);
  return new Set([
    ...FIXED.map((day) => `${year}-${day}`),
    ...MOVED.map((day) => nextMonday(`${year}-${day}`)),
    ...FROM_EASTER.map((days) => addDays(sunday, days)),
  ]);
}

const years = new Map<number, Set<string>>();

export function isHoliday(day: string): boolean {
  const year = Number(day.slice(0, 4));
  if (!years.has(year)) years.set(year, colombianHolidays(year));
  return years.get(year)!.has(day);
}
