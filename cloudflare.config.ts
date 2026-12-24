import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'yl-dental-clinic',
    compatibilityDate: '2026-12-17',
    env: {
      RESEND_API_KEY: bindings.secret(),
      TURNSTILE_SECRET_KEY: bindings.secret(),
      CLINIC_EMAIL_TO: bindings.secret(),
      EMAIL_FROM: bindings.secret(),
      RESEND_API_URL: bindings.secret(),
    },
  },
});
