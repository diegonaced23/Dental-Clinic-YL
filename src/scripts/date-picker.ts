import { todayInBogota } from '../lib/appointment/schema.ts';
import { addDays, addMonths, formatDay, formatMonth, formatShortMonth, formatShortWeekday, monthDays } from '../lib/calendar.ts';

const MOVES: Record<string, (day: string) => string> = {
  ArrowLeft: (day) => addDays(day, -1),
  ArrowRight: (day) => addDays(day, 1),
  ArrowUp: (day) => addDays(day, -7),
  ArrowDown: (day) => addDays(day, 7),
  PageUp: (day) => addMonths(day, -1),
  PageDown: (day) => addMonths(day, 1),
};

const STRIP_DAYS = 14;

/**
 * Tira con los próximos días y calendario completo para fechas más lejanas.
 * Ambos escriben AAAA-MM-DD en un input oculto y avisan con un evento input.
 */
export function initDatePicker(root: HTMLElement, isOpenDay: (day: string) => boolean): void {
  const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const input = find<HTMLInputElement>('input[type=hidden]');
  const trigger = find<HTMLButtonElement>('[data-trigger]');
  const strip = find('[data-days]');
  const template = find<HTMLTemplateElement & HTMLElement>('template');
  const panel = find('[role=dialog]');
  const title = find('[data-month]');
  const grid = find('tbody');
  const previous = find<HTMLButtonElement>('[data-previous-month]');
  const next = find<HTMLButtonElement>('[data-next-month]');

  const firstOpenDay = () => {
    const start = todayInBogota(new Date());
    return Array.from({ length: 60 }, (_, i) => addDays(start, i)).find(isOpenDay) ?? start;
  };
  /** El día con atención más cercano, buscando primero hacia donde se mueve la persona. */
  const nearestOpen = (day: string, step: 1 | -1): string => {
    for (const direction of [step, -step]) {
      for (let i = 0; i < 31; i++) {
        const candidate = addDays(day, i * direction);
        if (candidate < first) break;
        if (isOpenDay(candidate)) return candidate;
      }
    }
    return first;
  };
  const dayName = (day: string) => (isOpenDay(day) ? formatDay(day) : `${formatDay(day)}, cerrado`);

  let today = todayInBogota(new Date());
  let first = firstOpenDay();
  let active = first;

  const render = () => {
    const month = active.slice(0, 7);
    title.textContent = formatMonth(active);
    previous.disabled = month <= first.slice(0, 7);

    const days = monthDays(month);
    const rows: HTMLTableRowElement[] = [];
    days.forEach((day, i) => {
      if (i % 7 === 0) rows.push(document.createElement('tr'));
      const cell = document.createElement('td');
      if (day) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = String(Number(day.slice(8)));
        button.dataset.day = day;
        button.setAttribute('aria-label', day < today ? formatDay(day) : dayName(day));
        button.disabled = day < first || !isOpenDay(day);
        button.tabIndex = day === active ? 0 : -1;
        if (day === today) button.setAttribute('aria-current', 'date');
        button.setAttribute('aria-pressed', String(day === input.value));
        cell.append(button);
      }
      rows.at(-1)!.append(cell);
    });
    grid.replaceChildren(...rows);
  };

  const goTo = (day: string, focus: boolean) => {
    const step = day < active && focus ? -1 : 1;
    const target = nearestOpen(day < first ? first : day, step);
    const direction = Math.sign(Number(target.slice(0, 7).replace('-', '')) - Number(active.slice(0, 7).replace('-', '')));
    active = target;
    render();
    if (direction && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      grid.animate(
        [{ transform: `translateX(${direction * 28}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }],
        { duration: 280, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
      );
    }
    if (focus) grid.querySelector<HTMLButtonElement>(`[data-day="${active}"]`)!.focus();
  };

  const isOpen = () => trigger.getAttribute('aria-expanded') === 'true';
  const setOpen = (open: boolean) => {
    trigger.setAttribute('aria-expanded', String(open));
    panel.inert = !open;
  };
  const open = () => {
    today = todayInBogota(new Date());
    first = firstOpenDay();
    active = input.value >= first ? input.value : first;
    render();
    setOpen(true);
    grid.querySelector<HTMLButtonElement>(`[data-day="${active}"]`)!.focus({ preventScroll: true });
    panel.scrollIntoView({ block: 'nearest' });
  };
  const close = () => {
    setOpen(false);
    trigger.focus();
  };
  /** Una fecha lejana, elegida en el calendario, se agrega al final de la tira. */
  const renderStrip = () => {
    const start = todayInBogota(new Date());
    const days = Array.from({ length: STRIP_DAYS }, (_, i) => addDays(start, i));
    if (input.value && !days.includes(input.value)) days.push(input.value);
    strip.querySelectorAll('[data-added]').forEach((option) => option.remove());
    for (const day of days) {
      const option = (template.content.cloneNode(true) as DocumentFragment).firstElementChild as HTMLElement;
      const [weekday, number, month] = option.querySelectorAll('span, b');
      weekday!.textContent = formatShortWeekday(day);
      number!.textContent = String(Number(day.slice(8)));
      month!.textContent = formatShortMonth(day);
      const radio = option.querySelector('input')!;
      radio.value = day;
      radio.setAttribute('aria-label', dayName(day));
      radio.disabled = !isOpenDay(day);
      strip.append(option);
    }
    const chosen = strip.querySelector<HTMLInputElement>(`input[value="${input.value}"]`)!;
    chosen.checked = true;
    const option = chosen.parentElement!;
    strip.scrollTo({ left: option.offsetLeft - (strip.clientWidth - option.offsetWidth) / 2 });
  };
  const choose = (day: string) => {
    input.value = day;
    renderStrip();
    input.dispatchEvent(new Event('input', { bubbles: true }));
    close();
  };

  strip.addEventListener('input', (event) => {
    input.value = (event.target as HTMLInputElement).value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  trigger.addEventListener('click', () => (isOpen() ? close() : open()));
  previous.addEventListener('click', () => goTo(`${addMonths(active, -1).slice(0, 7)}-01`, false));
  next.addEventListener('click', () => goTo(`${addMonths(active, 1).slice(0, 7)}-01`, false));
  find('[data-clear]').addEventListener('click', () => choose(''));
  grid.addEventListener('click', (event) => {
    const day = (event.target as Element).closest<HTMLElement>('[data-day]')?.dataset.day;
    if (day) choose(day);
  });
  grid.addEventListener('keydown', (event) => {
    const move = MOVES[event.key];
    if (!move) return;
    event.preventDefault();
    goTo(move(active), true);
  });
  root.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen()) close();
  });
  document.addEventListener('pointerdown', (event) => {
    if (isOpen() && !root.contains(event.target as Node)) setOpen(false);
  });
  root.addEventListener('focusout', (event) => {
    if (isOpen() && event.relatedTarget && !root.contains(event.relatedTarget as Node)) setOpen(false);
  });
  renderStrip();
}
