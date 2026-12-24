import { describe, expect, test } from 'vitest';
import { appointmentSchema, normalizePhone, todayInBogota } from '../../src/lib/appointment/schema.ts';

test.each([
  ['300 123 4567', '+573001234567'], ['(300) 123-4567', '+573001234567'],
  ['573001234567', '+573001234567'], ['+57 300-123-4567', '+573001234567'],
  ['+1 305 555 0100', '+13055550100'],
  ['6011234567', null], ['300123456', null], ['hola', null], ['', null],
  ['+57 601 123 4567', null], ['300 123 4567 ext 2', null],
  ['+354 611 1234', null], ['+300 123 4567', null], ['\u202a+57 300\u2011123\u20114567\u202c', '+573001234567'],
])('normaliza %s', (raw, out) => expect(normalizePhone(raw)).toBe(out));

test('a las 8 p. m. en Bogotá sigue siendo el mismo día', () =>
  expect(todayInBogota(new Date('2027-01-16T01:00:00Z'))).toBe('2027-01-15'));

describe('appointmentSchema', () => {
  const schema = appointmentSchema(() => new Date('2027-01-16T01:00:00Z'));
  const input = {
    name: ' Ana Pérez ', phone: '300 123 4567', treatment: 'implantes', date: '2027-01-15', slot: 'tarde',
    consent: true, website: '', token: 'tok', requestId: '5b0c2f3e-7c1a-4e0b-9a53-0f6a2f1d9c11',
  requestedAt: '2027-01-16T01:00:00.000Z',
  };
  const message = (change: object) => {
    const result = schema.safeParse({ ...input, ...change });
    return result.success ? null : result.error.issues[0]!.message;
  };

  test('acepta hoy y normaliza nombre y teléfono', () =>
    expect(schema.parse(input)).toMatchObject({ name: 'Ana Pérez', phone: '+573001234567', date: '2027-01-15' }));
  test('acepta una fecha futura', () => expect(message({ date: '2027-02-01' })).toBeNull());
  test('trata la fecha vacía como sin preferencia', () =>
    expect(schema.parse({ ...input, date: '' }).date).toBeUndefined());

  test.each([
    ['ayer', { date: '2027-01-14' }, 'Elige una fecha a partir de hoy.'],
    ['fecha inexistente', { date: '2027-02-31' }, 'Elige una fecha a partir de hoy.'],
    ['nombre corto', { name: 'A' }, 'Escribe tu nombre.'],
    ['nombre muy largo', { name: 'a'.repeat(81) }, 'Escribe un nombre más corto.'],
    ['teléfono', { phone: '123' }, 'Escribe un número de WhatsApp válido, por ejemplo 300 123 4567.'],
    ['otro sin especificar', { treatment: 'otro', otherTreatment: ' ' }, 'Cuéntanos qué tratamiento buscas.'],
    ['otro muy largo', { treatment: 'otro', otherTreatment: 'a'.repeat(81) }, 'Escríbelo más corto.'],
    ['comentario muy largo', { notes: 'a'.repeat(601) }, 'Escribe un mensaje más corto.'],
    ['autorización', { consent: false }, 'Necesitamos tu autorización para contactarte.'],
  ])('rechaza: %s', (_n, change, expected) => expect(message(change)).toBe(expected));

  test('acepta otro tratamiento, comentario y cualquier horario', () =>
    expect(schema.parse({ ...input, treatment: 'otro', otherTreatment: ' Blanqueamiento ', notes: ' Hola ', slot: 'cualquiera' }))
      .toMatchObject({ otherTreatment: 'Blanqueamiento', notes: 'Hola', slot: 'cualquiera' }));
  test('no acepta días ni horarios cerrados', () => {
    const open = appointmentSchema(() => new Date('2027-01-13T15:00:00Z'), [{ schema: 'Mo-Fr 08:00-17:30' }, { schema: 'Sa 08:00-12:00' }]);
    const issue = (change: object) => {
      const found = open.safeParse({ ...input, name: '', ...change }).error!.issues.find((i) => i.path[0] !== 'name');
      return found && [found.path[0], found.message];
    };
    expect(issue({ date: '2027-01-17', slot: 'cualquiera' })).toEqual(['date', 'Ese día no hay atención. Elige otro.']);
    expect(issue({ date: '2027-01-16', slot: 'tarde' })).toEqual(['slot', 'Ese día solo hay atención en la mañana.']);
    expect(issue({ date: '2027-01-16', slot: 'manana' })).toBeUndefined();
    expect(issue({ date: '', slot: 'tarde' })).toBeUndefined();
  });
  test('pide especificar aunque haya otros errores', () => {
    const result = schema.safeParse({ ...input, name: '', treatment: 'otro' });
    expect(result.error!.issues.map((i) => i.path[0])).toEqual(expect.arrayContaining(['name', 'otherTreatment']));
  });

  test.each([{ treatment: 'otra-cosa' }, { requestId: 'x' }, { slot: 'noche' }])('rechaza %o', (change) =>
    expect(message(change)).not.toBeNull());
});
