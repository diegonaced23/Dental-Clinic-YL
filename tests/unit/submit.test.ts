import { expect, test, vi } from 'vitest';
import type { AppointmentInput } from '../../src/lib/appointment/schema.ts';
import { createServices } from '../../src/lib/appointment/services.ts';
import { submitAppointment } from '../../src/lib/appointment/submit.ts';

const input: AppointmentInput = {
  name: 'Ana', phone: '+573001234567', treatment: 'sonrisa', slot: 'manana', consent: true, website: '',
  token: 'tok', requestId: '5b0c2f3e-7c1a-4e0b-9a53-0f6a2f1d9c11',
  requestedAt: '2027-01-16T00:58:00.000Z',
};
const deps = () => ({
  verifyHuman: vi.fn(async () => true), sendEmail: vi.fn(async () => true),
  now: () => new Date('2027-01-16T01:00:00Z'), policyVersion: '1.0',
});

test('envía una vez con el id de la solicitud como clave', async () => {
  const d = deps();
  expect(await submitAppointment(input, d)).toEqual({ ok: true });
  expect(d.sendEmail).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ subject: expect.any(String) }), input.requestId);
});
test('un reintento produce exactamente el mismo correo', async () => {
  const d = deps();
  await submitAppointment(input, d);
  await submitAppointment(input, { ...d, now: () => new Date('2027-01-16T01:10:00Z') });
  const calls = d.sendEmail.mock.calls as unknown[][];
  expect(calls[1]).toEqual(calls[0]);
});
test('si la hora cambia entre reintentos, la clave también: Resend rechaza una clave con otro cuerpo', async () => {
  const d = deps();
  const wrongClock = { ...input, requestedAt: '2020-01-01T00:00:00.000Z' };
  await submitAppointment(wrongClock, d);
  await submitAppointment(wrongClock, { ...d, now: () => new Date('2027-01-16T01:01:00Z') });
  const [first, second] = d.sendEmail.mock.calls as unknown[][];
  expect(second![1]).not.toBe(first![1]);
});
test('si el reloj del paciente está mal, usa la hora del servidor', async () => {
  const d = deps();
  await submitAppointment({ ...input, requestedAt: '2020-01-01T00:00:00.000Z' }, d);
  const [mail] = (d.sendEmail.mock.calls as unknown[][])[0] as [{ text: string }];
  expect(mail.text).toContain('15 de enero de 2027');
});
test('el campo trampa no finge éxito', async () => {
  const d = deps();
  expect(await submitAppointment({ ...input, website: 'x' }, d)).toEqual({ ok: false, reason: 'human' });
  expect(d.sendEmail).not.toHaveBeenCalled();
});
test('Turnstile rechazado', async () => {
  const d = { ...deps(), verifyHuman: vi.fn(async () => false) };
  expect(await submitAppointment(input, d)).toEqual({ ok: false, reason: 'human' });
  expect(d.sendEmail).not.toHaveBeenCalled();
});
test.each([async () => false, async () => { throw new Error('x'); }])('correo fallido', async (sendEmail) =>
  expect(await submitAppointment(input, { ...deps(), sendEmail })).toEqual({ ok: false, reason: 'email' }));

const env = { resendKey: 'rk', resendUrl: 'https://api.resend.com/emails', from: 'YL <a@b.co>', to: 'c@gmail.com', turnstileSecret: 'ts' };
const mail = { subject: 's', html: 'h', text: 't' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

test('Turnstile: petición y resultado', async () => {
  const f = vi.fn(async (_u: RequestInfo | URL, _i?: RequestInit) => json({ success: true }));
  expect(await createServices(env, f).verifyHuman('tok')).toBe(true);
  const [url, init] = f.mock.calls[0]!;
  expect(url).toBe('https://challenges.cloudflare.com/turnstile/v0/siteverify');
  expect(JSON.parse(init!.body as string)).toEqual({ secret: 'ts', response: 'tok' });
  expect(await createServices(env, async () => json({ success: false })).verifyHuman('tok')).toBe(false);
});
test('Resend: cabeceras y cuerpo', async () => {
  const f = vi.fn(async (_u: RequestInfo | URL, _i?: RequestInit) => json({ id: '1' }));
  expect(await createServices(env, f).sendEmail(mail, 'clave')).toBe(true);
  const [url, init] = f.mock.calls[0]!;
  expect(url).toBe(env.resendUrl);
  expect(init!.headers).toMatchObject({ Authorization: 'Bearer rk', 'Idempotency-Key': 'clave' });
  expect(JSON.parse(init!.body as string)).toEqual({ from: env.from, to: [env.to], ...mail });
});
test.each([
  ['respuesta 500', async () => json({}, 500)],
  ['error de red', async () => { throw new TypeError('red'); }],
])('servicios fallan cerrados: %s', async (_n, f) => {
  const s = createServices(env, f);
  expect(await s.sendEmail(mail, 'k')).toBe(false);
  expect(await s.verifyHuman('t')).toBe(false);
});
test('corta a los 8 segundos', async () => {
  vi.useFakeTimers();
  const hang = (_u: RequestInfo | URL, i?: RequestInit) =>
    new Promise<Response>((_, no) => i!.signal!.addEventListener('abort', () => no(new Error('abort'))));
  const pending = createServices(env, hang).sendEmail(mail, 'k');
  await vi.advanceTimersByTimeAsync(8000);
  expect(await pending).toBe(false);
  vi.useRealTimers();
});
