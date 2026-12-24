import { actions } from 'astro:actions';
import { TURNSTILE_SITE_KEY } from 'astro:env/client';
import { appointmentSchema, normalizePhone, NOTES_MAX } from '../lib/appointment/schema.ts';
import { openSlots, slotNote, type Hours, type OpenSlot } from '../lib/opening.ts';
import { formatDay } from '../lib/calendar.ts';
import { createScene } from './appointment-scene.ts';
import { initDatePicker } from './date-picker.ts';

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
const FIELDS = ['name', 'phone', 'treatment', 'otherTreatment', 'date', 'slot', 'notes', 'consent'] as const;
type Field = (typeof FIELDS)[number];
const isField = (name: string): name is Field => (FIELDS as readonly string[]).includes(name);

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

const SLOT_PHRASES: Record<string, string> = { manana: 'en la mañana', tarde: 'en la tarde' };

export function initAppointmentForm(form: HTMLFormElement): void {
  const section = form.closest('section')!;
  const input = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
  /** Vale para cualquier control: en un grupo de opciones devuelve la elegida, o ''. */
  const valueOf = (name: string) => (form.elements.namedItem(name) as HTMLInputElement | RadioNodeList).value;
  const errorOf = (name: Field) => form.querySelector<HTMLElement>(`#error-${name}`)!;
  /** El elemento que lleva el error; en los grupos y la fecha no es el propio input. */
  const holderOf = (name: Field) => form.querySelector<HTMLElement>(`[aria-describedby~="error-${name}"]`)!;

  const button = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
  const buttonLabel = button.querySelector<HTMLElement>('[data-label]')!;
  const idleLabel = buttonLabel.textContent;
  const formError = form.querySelector<HTMLElement>('[data-form-error]')!;
  const other = form.querySelector<HTMLElement>('[data-other]')!;
  const counter = form.querySelector<HTMLElement>('[data-counter]')!;
  const done = section.querySelector<HTMLElement>('[data-done]')!;
  const success = section.querySelector<HTMLElement>('[role=status]')!;
  const human = createHumanCheck(form.querySelector<HTMLElement>('[data-turnstile]')!);
  const say = section.querySelector<HTMLElement>('[data-say]')!;
  const idleSay = say.textContent;
  const showScene = createScene(section);
  const hours = JSON.parse(form.dataset.hours!) as Hours[];
  const slotHint = form.querySelector<HTMLElement>('[data-slot-hint]')!;
  const schema = appointmentSchema(() => new Date(), hours);

  // Identifica la solicitud: se repite al reintentar con los mismos datos, para no duplicar el correo.
  let request: { id: string; at: string } | null = null;
  let sending = false;

  const setError = (name: Field, message: string) => {
    const holder = holderOf(name);
    if (message) holder.setAttribute('aria-invalid', 'true');
    else holder.removeAttribute('aria-invalid');
    errorOf(name).textContent = message;
  };

  /** Desactiva las jornadas sin atención en la fecha elegida. */
  const limitSlots = () => {
    const date = valueOf('date');
    const open = date ? openSlots(hours, date, new Date()) : [];
    const limited = open.length === 1;
    for (const option of form.querySelectorAll<HTMLInputElement>('input[name=slot]')) {
      const closed = limited && option.value !== 'cualquiera' && !open.includes(option.value as OpenSlot);
      option.disabled = closed;
      if (closed && option.checked) form.querySelector<HTMLInputElement>(`input[name=slot][value=${open[0]}]`)!.checked = true;
    }
    slotHint.textContent = limited ? slotNote(open[0]!) : '';
  };

  const refresh = () => {
    limitSlots();
    const treatment = valueOf('treatment');
    const date = valueOf('date');
    const slot = valueOf('slot');
    const isOther = treatment === 'otro';
    other.classList.toggle('open', isOther);
    other.inert = !isOther;
    counter.textContent = valueOf('notes') ? `${valueOf('notes').length} de ${NOTES_MAX}` : '';
    showScene(treatment, form.querySelector('input[name=treatment]:checked'));

    const firstName = valueOf('name').trim().split(/\s+/)[0];
    const when = [date && `el ${formatDay(date).replace(',', '')}`, SLOT_PHRASES[slot]].filter(Boolean).join(', ');
    say.textContent =
      firstName || when
        ? `${firstName ? `${firstName}, buscamos` : 'Buscamos'} un espacio para ti${when && ` ${when}`}. Te escribimos por WhatsApp para confirmar.`
        : idleSay;
  };

  form.addEventListener('input', (event) => {
    request = null;
    const { name } = event.target as HTMLInputElement;
    if (isField(name)) setError(name, '');
    if (name === 'treatment') setError('otherTreatment', '');
    if (name === 'name' || name === 'phone') input(name).parentElement!.classList.remove('valid');
    refresh();
  });

  // Al salir del campo, confirma lo que está bien. Los errores se muestran solo al enviar.
  form.addEventListener('focusout', (event) => {
    const { name, value } = event.target as HTMLInputElement;
    if (name === 'name') input(name).parentElement!.classList.toggle('valid', value.trim().length >= 2);
    if (name === 'phone') {
      const phone = normalizePhone(value);
      input(name).parentElement!.classList.toggle('valid', phone !== null);
      const local = /^\+57(\d{3})(\d{3})(\d{4})$/.exec(phone ?? '');
      if (local) input(name).value = local.slice(1).join(' ');
    }
  });

  initDatePicker(form.querySelector<HTMLElement>('[data-date-picker]')!, (day) => openSlots(hours, day, new Date()).length > 0);
  refresh(); // el navegador puede restaurar valores al volver atrás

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
    const treatment = (event.target as Element).closest<HTMLElement>('a[data-treatment]')?.dataset.treatment;
    if (!treatment) return;
    const option = form.querySelector<HTMLInputElement>(`input[name=treatment][value="${treatment}"]`)!;
    option.checked = true;
    option.dispatchEvent(new Event('input', { bubbles: true }));
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (sending) return;
    formError.hidden = true;

    request ??= { id: crypto.randomUUID(), at: new Date().toISOString() };
    const checked = schema.safeParse({
      name: valueOf('name'),
      phone: valueOf('phone'),
      treatment: valueOf('treatment'),
      otherTreatment: valueOf('treatment') === 'otro' ? valueOf('otherTreatment') : undefined,
      date: valueOf('date'),
      slot: valueOf('slot'),
      notes: valueOf('notes'),
      consent: input('consent').checked,
      website: valueOf('website'),
      token: '',
      requestId: request.id,
      requestedAt: request.at,
    });
    for (const name of FIELDS) {
      setError(name, checked.error?.issues.find((issue) => issue.path[0] === name)?.message ?? '');
    }
    if (!checked.success) {
      const first = FIELDS.find((name) => checked.error.issues.some((issue) => issue.path[0] === name));
      if (first) {
        const holder = holderOf(first);
        (holder.matches('fieldset') ? holder.querySelector('input')! : holder).focus();
      }
      return;
    }

    sending = true;
    button.disabled = true;
    button.classList.add('sending');
    buttonLabel.textContent = 'Enviando…';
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
    button.classList.remove('sending');
    buttonLabel.textContent = idleLabel;

    if (sent) {
      form.hidden = true;
      done.classList.add('shown');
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
