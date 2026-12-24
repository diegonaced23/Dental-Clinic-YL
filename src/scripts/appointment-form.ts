import { actions } from 'astro:actions';
import { TURNSTILE_SITE_KEY } from 'astro:env/client';
import { appointmentSchema, todayInBogota } from '../lib/appointment/schema.ts';

type Turnstile = {
  render(element: HTMLElement, options: Record<string, unknown>): string;
  reset(id: string): void;
};
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

const TURNSTILE_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const TOKEN_WAIT_MS = 12_000;
const ACTION_WAIT_MS = 20_000;
const FIELDS = ['name', 'phone', 'treatment', 'date', 'slot', 'consent'] as const;

/** Entrega un token vigente de Turnstile, o null si no carga o no responde a tiempo. */
function createHumanCheck(element: HTMLElement) {
  let token: string | null = null;
  let widget: string | null = null;
  let loading: Promise<void> | null = null;
  let waiting: ((token: string | null) => void) | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** Mientras la persona resuelve el reto no corre el límite de espera. */
  let interacting = false;

  const update = (value: string | null) => {
    token = value;
    if (value) waiting?.(value);
  };
  const startTimer = () => {
    clearTimeout(timer);
    if (waiting && !interacting) timer = setTimeout(() => waiting?.(null), TOKEN_WAIT_MS);
  };
  const setInteracting = (value: boolean) => {
    interacting = value;
    startTimer();
  };
  const load = () =>
    (loading ??= new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = TURNSTILE_URL;
      script.onload = () => resolve();
      script.onerror = () => {
        loading = null;
        script.remove();
        reject(new Error('Turnstile no cargó'));
      };
      document.head.append(script);
    }).then(() => {
      widget = window.turnstile!.render(element, {
        sitekey: TURNSTILE_SITE_KEY,
        appearance: 'interaction-only',
        language: 'es',
        'refresh-expired': 'auto',
        callback: (value: string) => update(value),
        'expired-callback': () => update(null),
        'error-callback': () => update(null),
        'before-interactive-callback': () => setInteracting(true),
        'after-interactive-callback': () => setInteracting(false),
        'timeout-callback': () => setInteracting(false),
      });
    }));

  return {
    preload: () => void load().catch(() => {}),
    reset() {
      token = null;
      if (widget) window.turnstile?.reset(widget);
    },
    getToken(): Promise<string | null> {
      if (token) return Promise.resolve(token);
      return new Promise((resolve) => {
        waiting = (value) => {
          clearTimeout(timer);
          waiting = null;
          resolve(value);
        };
        startTimer(); // incluye la descarga de Turnstile, que en una red mala puede no terminar
        load().catch(() => waiting?.(null));
      });
    },
  };
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Sin respuesta')), ms);
    promise.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

export function initAppointmentForm(form: HTMLFormElement): void {
  const control = (name: string) => form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement;
  const button = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
  const buttonLabel = button.textContent;
  const formError = form.querySelector<HTMLElement>('[data-form-error]')!;
  const success = form.parentElement!.querySelector<HTMLElement>('[role=status]')!;
  const human = createHumanCheck(form.querySelector<HTMLElement>('[data-turnstile]')!);
  const schema = appointmentSchema(() => new Date());

  // Identifica la solicitud: se repite al reintentar con los mismos datos, para no duplicar el correo.
  let request: { id: string; at: string } | null = null;
  let sending = false;

  (control('date') as HTMLInputElement).min = todayInBogota(new Date());

  const setError = (name: string, message: string) => {
    control(name).toggleAttribute('aria-invalid', false);
    if (message) control(name).setAttribute('aria-invalid', 'true');
    form.querySelector(`#error-${name}`)!.textContent = message;
  };

  form.addEventListener('input', (event) => {
    request = null;
    const { name } = event.target as HTMLInputElement;
    if ((FIELDS as readonly string[]).includes(name)) setError(name, '');
  });

  const nearby = new IntersectionObserver(
    ([entry]) => {
      if (!entry!.isIntersecting) return;
      nearby.disconnect();
      human.preload();
    },
    { rootMargin: '600px' },
  );
  nearby.observe(form);

  document.addEventListener('click', (event) => {
    const treatment = (event.target as Element).closest<HTMLElement>('[data-treatment]')?.dataset.treatment;
    if (!treatment) return;
    control('treatment').value = treatment;
    request = null;
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (sending) return;
    formError.hidden = true;

    request ??= { id: crypto.randomUUID(), at: new Date().toISOString() };
    const input = {
      name: control('name').value,
      phone: control('phone').value,
      treatment: control('treatment').value,
      date: control('date').value,
      slot: control('slot').value,
      consent: (control('consent') as HTMLInputElement).checked,
      website: control('website').value,
      token: '',
      requestId: request.id,
      requestedAt: request.at,
    };
    const checked = schema.safeParse(input);
    for (const name of FIELDS) {
      setError(name, checked.error?.issues.find((issue) => issue.path[0] === name)?.message ?? '');
    }
    if (!checked.success) {
      const first = FIELDS.find((name) => checked.error.issues.some((issue) => issue.path[0] === name));
      if (first) control(first).focus();
      return;
    }

    sending = true;
    button.disabled = true;
    button.textContent = 'Enviando…';
    let sent = false;
    try {
      const token = await human.getToken();
      if (token) {
        const { data } = await withTimeout(actions.requestAppointment({ ...checked.data, token }), ACTION_WAIT_MS);
        sent = data?.ok === true;
      }
    } catch {
      sent = false;
    }
    sending = false;
    button.disabled = false;
    button.textContent = buttonLabel;

    if (sent) {
      form.hidden = true;
      success.textContent = 'Recibimos tu solicitud. El consultorio te escribirá por WhatsApp para confirmar la hora.';
      success.focus();
    } else {
      human.reset();
      formError.hidden = false;
      formError.focus();
    }
  });

  button.disabled = false;
}
