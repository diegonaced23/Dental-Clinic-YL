import { buildAppointmentEmail, type EmailMessage } from './email.ts';
import type { AppointmentInput } from './schema.ts';

export type Deps = {
  verifyHuman(token: string): Promise<boolean>;
  sendEmail(message: EmailMessage, idempotencyKey: string): Promise<boolean>;
  now(): Date;
  policyVersion: string;
};
export type SubmitResult = { ok: true } | { ok: false; reason: 'human' | 'email' };

const HOUR = 60 * 60 * 1000;

/**
 * Con la hora del navegador, un reintento genera un correo idéntico y Resend no lo duplica. Si ese reloj
 * no es creíble se usa el del servidor y una clave nueva, porque Resend rechaza una clave con otro cuerpo:
 * es preferible un correo repetido a decirle al paciente que falló.
 */
function identify({ requestId, requestedAt }: AppointmentInput, now: Date): { receivedAt: Date; key: string } {
  const requested = new Date(requestedAt);
  return Math.abs(now.getTime() - requested.getTime()) < HOUR
    ? { receivedAt: requested, key: requestId }
    : { receivedAt: now, key: `${requestId}-${now.getTime()}` };
}

export async function submitAppointment(input: AppointmentInput, deps: Deps): Promise<SubmitResult> {
  // No se finge éxito con el campo trampa: el autocompletado de una persona real también podría llenarlo.
  if (input.website || !(await deps.verifyHuman(input.token))) return { ok: false, reason: 'human' };

  const { receivedAt, key } = identify(input, deps.now());
  const message = buildAppointmentEmail(input, { receivedAt, policyVersion: deps.policyVersion });
  const sent = await deps.sendEmail(message, key).catch(() => false);
  return sent ? { ok: true } : { ok: false, reason: 'email' };
}
