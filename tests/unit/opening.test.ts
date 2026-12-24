import { expect, test } from 'vitest';
import { openSlots } from '../../src/lib/opening.ts';

const hours = [{ schema: 'Mo-Fr 08:00-17:30' }, { schema: 'Sa 08:00-12:00' }];
const now = new Date('2027-01-13T15:00:00Z'); // miércoles, 10:00 a. m. en Bogotá

test.each([
  ['viernes', '2027-01-15', ['manana', 'tarde']],
  ['sábado', '2027-01-16', ['manana']],
  ['domingo', '2027-01-17', []],
  ['hoy en la mañana', '2027-01-13', ['manana', 'tarde']],
])('%s', (_n, day, slots) => expect(openSlots(hours, day, now)).toEqual(slots));

test('hoy solo ofrece lo que falta', () => {
  expect(openSlots(hours, '2027-01-13', new Date('2027-01-13T18:00:00Z'))).toEqual(['tarde']); // 1:00 p. m.
  expect(openSlots(hours, '2027-01-13', new Date('2027-01-13T22:30:00Z'))).toEqual([]); // 5:30 p. m.
});
test('sin horario definido no bloquea nada', () =>
  expect(openSlots([{}], '2027-01-17', now)).toEqual(['manana', 'tarde']));
