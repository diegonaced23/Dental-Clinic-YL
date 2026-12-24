const START = 140;

/**
 * Al bajar, los títulos viajan de la parte superior al centro del borde derecho, y vuelven al subir.
 * También marca con aria-current la sección que se está viendo.
 */
export function initSideNav(header: HTMLElement): void {
  const movers = [...header.querySelectorAll<HTMLAnchorElement>('nav a')];
  const links = movers.filter((link) => link.hash); // sin las redes sociales
  const sections = links.map((link) => document.querySelector<HTMLElement>(link.hash)!);
  const end = document.querySelector<HTMLElement>('#cita')!;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let side = false;

  const centers = () =>
    movers.map((link) => {
      const box = link.getBoundingClientRect();
      return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    });

  const move = (toSide: boolean, animated: boolean) => {
    side = toSide;
    const before = centers();
    movers.forEach((link) => link.getAnimations().forEach((animation) => animation.cancel()));
    header.classList.toggle('side', side);
    if (!animated || still.matches) return;
    const after = centers();
    movers.forEach((link, i) => {
      const x = before[i]!.x - after[i]!.x;
      const y = before[i]!.y - after[i]!.y;
      link.animate(
        // Al costado el texto va en vertical: el giro lo hace partir como se veía antes.
        [{ transform: `translate(${x}px, ${y}px) rotate(${side ? -90 : 90}deg)` }, { transform: 'none' }],
        { duration: 850, delay: i * 55, easing: 'cubic-bezier(0.3, 0.9, 0.2, 1)', fill: 'backwards' },
      );
    });
  };

  const markCurrent = () => {
    const middle = innerHeight / 2;
    const passed = (section: HTMLElement) => section.getBoundingClientRect().top <= middle;
    const current = passed(end) ? -1 : sections.findLastIndex(passed);
    links.forEach((link, i) => {
      if (i === current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  };

  let queued = false;
  const update = () => {
    queued = false;
    if (scrollY > START !== side) move(!side, true);
    markCurrent();
  };
  addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  }, { passive: true });

  move(scrollY > START, false);
  markCurrent();
}
