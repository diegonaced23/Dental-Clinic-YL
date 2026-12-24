import type { Deps } from './submit.ts';

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const TIMEOUT_MS = 8000;

type ServicesEnv = { resendKey: string; resendUrl: string; from: string; to: string; turnstileSecret: string };

export function createServices(
  env: ServicesEnv,
  fetchFn: typeof fetch = (input, init) => fetch(input, init),
): Pick<Deps, 'verifyHuman' | 'sendEmail'> {
  /** Devuelve null ante un error de red, una respuesta que no sea 2xx o más de 8 segundos de espera. */
  async function post(url: string, body: unknown, headers: Record<string, string> = {}): Promise<Response | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const response = await fetchFn(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      return response.ok ? response : null;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    async verifyHuman(token) {
      const response = await post(SITEVERIFY_URL, { secret: env.turnstileSecret, response: token });
      const result = (await response?.json().catch(() => null)) as { success?: boolean } | null | undefined;
      return result?.success === true;
    },
    async sendEmail(message, idempotencyKey) {
      const response = await post(
        env.resendUrl,
        { from: env.from, to: [env.to], ...message },
        { Authorization: `Bearer ${env.resendKey}`, 'Idempotency-Key': idempotencyKey },
      );
      return response !== null;
    },
  };
}
