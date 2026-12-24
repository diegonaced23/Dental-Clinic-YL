import { expect, test } from 'vitest';
import { addDays, addMonths, monthDays } from '../../src/lib/calendar.ts';

test('el mes empieza en lunes, con huecos antes del día 1', () => {
  const days = monthDays('2027-01'); // el 1 de enero de 2027 es viernes
  expect(days.slice(0, 6)).toEqual([null, null, null, null, '2027-01-01', '2027-01-02']);
  expect(days.at(-1)).toBe('2027-01-31');
});
test('febrero bisiesto', () => expect(monthDays('2028-02').at(-1)).toBe('2028-02-29'));
test('suma días cruzando de año', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(addDays('2027-01-01', -7)).toBe('2026-12-25');
});
test('suma meses sin saltarse los cortos', () => {
  expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
  expect(addMonths('2026-12-15', 1)).toBe('2027-01-15');
  expect(addMonths('2027-01-15', -1)).toBe('2026-12-15');
});
