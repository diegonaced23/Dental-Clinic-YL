import { defineAction } from 'astro:actions';
import {
  CLINIC_EMAIL_TO,
  EMAIL_FROM,
  RESEND_API_KEY,
  RESEND_API_URL,
  TURNSTILE_SECRET_KEY,
} from 'astro:env/server';
import clinic from '../data/clinic.json';
import { appointmentSchema } from '../lib/appointment/schema.ts';
import { createServices } from '../lib/appointment/services.ts';
import { submitAppointment, type SubmitResult } from '../lib/appointment/submit.ts';

export const server = {
  requestAppointment: defineAction({
    input: appointmentSchema(() => new Date(), clinic.hours),
    handler: (input): Promise<SubmitResult> =>
      submitAppointment(input, {
        ...createServices({
          resendKey: RESEND_API_KEY,
          resendUrl: RESEND_API_URL,
          from: EMAIL_FROM,
          to: CLINIC_EMAIL_TO,
          turnstileSecret: TURNSTILE_SECRET_KEY,
        }),
        now: () => new Date(),
        policyVersion: clinic.policyVersion,
      }),
  }),
};
