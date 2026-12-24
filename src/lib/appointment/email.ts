import { whatsappLink } from '../whatsapp.ts';
import { SLOTS, TREATMENTS, type AppointmentInput } from './schema.ts';

export type EmailMessage = { subject: string; html: string; text: string };

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => ENTITIES[c]!);

const oneLine = (value: string) => value.replace(/\s+/g, ' ').trim();

const formatDate = (date: Date, timeZone: string) =>
  new Intl.DateTimeFormat('es-CO', { dateStyle: 'full', timeZone }).format(date);
const formatTime = (date: Date) =>
  new Intl.DateTimeFormat('es-CO', { timeStyle: 'short', timeZone: 'America/Bogota' }).format(date);

export function buildAppointmentEmail(
  input: AppointmentInput,
  meta: { receivedAt: Date; policyVersion: string },
): EmailMessage {
  const name = oneLine(input.name);
  const treatment =
    input.treatment === 'otro' ? `Otro (${oneLine(input.otherTreatment ?? '')})` : TREATMENTS[input.treatment];
  const chat = whatsappLink(
    input.phone,
    `Hola ${name.split(' ')[0]}, te escribimos de YL Dental Clinic por tu solicitud de valoración.`,
  );
  const rows: [string, string][] = [
    ['Nombre', name],
    ['WhatsApp', input.phone],
    ['Tratamiento', treatment],
    ['Fecha preferida', input.date ? formatDate(new Date(`${input.date}T00:00:00Z`), 'UTC') : 'Sin preferencia'],
    ['Horario', SLOTS[input.slot]],
  ];
  if (input.notes) rows.push(['Comentario', input.notes]);
  const consent =
    `Autorizó el tratamiento de sus datos el ${formatDate(meta.receivedAt, 'America/Bogota')} ` +
    `a las ${formatTime(meta.receivedAt)} (hora de Colombia), política versión ${meta.policyVersion}.`;

  const cells = rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:8px 24px 8px 0;color:#6f4b2d;vertical-align:top">${label}</td>` +
        `<td style="padding:8px 0;font-weight:600">${escapeHtml(value).replace(/\r?\n/g, '<br>')}</td></tr>`,
    )
    .join('');

  return {
    subject: `Nueva solicitud: ${treatment}, ${name}`,
    html:
      `<div style="font-family:Arial,sans-serif;font-size:16px;color:#0c0907;max-width:560px">` +
      `<h1 style="font-size:22px;font-weight:600">Nueva solicitud de valoración</h1>` +
      `<table style="border-collapse:collapse">${cells}</table>` +
      `<p style="margin:28px 0"><a href="${escapeHtml(chat)}" style="background:#efd9a4;color:#0c0907;` +
      `padding:14px 22px;border-radius:6px;text-decoration:none;font-weight:600">Escribirle por WhatsApp</a></p>` +
      `<p style="font-size:13px;color:#6b625b">${escapeHtml(consent)}</p></div>`,
    text: [
      'Nueva solicitud de valoración',
      '',
      ...rows.map(([label, value]) => `${label}: ${value}`),
      '',
      `Escribirle por WhatsApp: ${chat}`,
      '',
      consent,
    ].join('\n'),
  };
}
