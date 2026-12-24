/** Cambia la imagen de fondo según el tratamiento; la nueva se abre en círculo desde el botón elegido. */
export function createScene(section: HTMLElement): (treatment: string, origin: Element | null) => void {
  const layers = [...section.querySelectorAll<HTMLElement>('[data-scene]')];
  const byName = (name: string) => layers.find((layer) => layer.dataset.scene === name);
  const base = byName('portada')!;
  let current = base;
  let top = 0;

  return (treatment, origin) => {
    const next = byName(treatment) ?? base;
    if (next === current) return;
    current = next;
    next.style.zIndex = String(++top);
    next.classList.add('on');
    const settle = () => {
      if (current !== next) return;
      for (const layer of layers) layer.classList.toggle('on', layer === next);
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return settle();

    const area = next.getBoundingClientRect();
    const from = (origin ?? section).getBoundingClientRect();
    const at = `${from.left + from.width / 2 - area.left}px ${from.top + from.height / 2 - area.top}px`;
    const radius = Math.hypot(area.width, area.height);
    next.animate([{ clipPath: `circle(0 at ${at})` }, { clipPath: `circle(${radius}px at ${at})` }], {
      duration: 1300,
      easing: 'cubic-bezier(0.3, 0.7, 0.2, 1)',
    }).onfinish = settle;
  };
}
