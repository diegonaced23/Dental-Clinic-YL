import { expect, test } from 'vitest';
import { buildAppointmentEmail } from '../../src/lib/appointment/email.ts';
import type { AppointmentInput } from '../../src/lib/appointment/schema.ts';
import { whatsappLink } from '../../src/lib/whatsapp.ts';

const input: AppointmentInput = {
  name: 'Ana Pérez', phone: '+573001234567', treatment: 'implantes', date: '2027-01-20', slot: 'tarde',
  consent: true, website: '', token: 't', requestId: '5b0c2f3e-7c1a-4e0b-9a53-0f6a2f1d9c11',
  requestedAt: '2027-01-16T01:00:00.000Z',
};
const meta = { receivedAt: new Date('2027-01-16T01:05:00Z'), policyVersion: '1.0' };

test('arma el enlace de WhatsApp', () =>
  expect(whatsappLink('+57 300 123 4567', 'Hola & adiós')).toBe('https://wa.me/573001234567?text=Hola%20%26%20adi%C3%B3s'));

test('asunto con tratamiento y nombre', () =>
  expect(buildAppointmentEmail(input, meta).subject).toBe('Nueva solicitud: Implantes, Ana Pérez'));

test('el nombre no puede partir el asunto ni inyectar HTML', () => {
  const mail = buildAppointmentEmail({ ...input, name: '<b>Ana</b>\r\nBcc: otro@x.com' }, meta);
  expect(mail.subject).not.toMatch(/[\r\n]/);
  expect(mail.html).toContain('&lt;b&gt;Ana&lt;/b&gt;');
  expect(mail.html).not.toContain('<b>Ana</b>');
});

test('enlace al chat con saludo por el primer nombre', () => {
  const link = `https://wa.me/573001234567?text=${encodeURIComponent('Hola Ana, te escribimos de YL Dental Clinic por tu solicitud de valoración.')}`;
  const mail = buildAppointmentEmail(input, meta);
  expect(mail.html).toContain(link);
  expect(mail.text).toContain(link);
});

test('fecha preferida, o sin preferencia', () => {
  expect(buildAppointmentEmail(input, meta).text).toContain('miércoles, 20 de enero de 2027');
  expect(buildAppointmentEmail({ ...input, date: undefined }, meta).text).toContain('Sin preferencia');
});

test('registra cuándo y con qué política se autorizó', () => {
  const { text } = buildAppointmentEmail(input, meta);
  expect(text).toContain('15 de enero de 2027');
  expect(text).toMatch(/8:05/);
  expect(text).toContain('versión 1.0');
});

test('incluye el otro tratamiento y el comentario, sin inyección', () => {
  const mail = buildAppointmentEmail(
    { ...input, treatment: 'otro', otherTreatment: 'Blanqueamiento\r\nBcc: x', notes: 'Primera línea\n<img src=x>' }, meta);
  expect(mail.subject).toBe('Nueva solicitud: Otro (Blanqueamiento Bcc: x), Ana Pérez');
  expect(mail.text).toContain('Comentario: Primera línea\n<img src=x>');
  expect(mail.html).toContain('Primera línea<br>&lt;img src=x&gt;');
});
test('ignora lo escrito en otro si eligió un tratamiento, y omite el comentario vacío', () => {
  const { subject, text } = buildAppointmentEmail({ ...input, otherTreatment: 'Blanqueamiento' }, meta);
  expect(subject + text).not.toContain('Blanqueamiento');
  expect(text).not.toContain('Comentario');
});
