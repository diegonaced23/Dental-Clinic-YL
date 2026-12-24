export function initCarousel(root: HTMLElement): void {
  const track = root.querySelector<HTMLElement>('[data-track]')!;
  const previous = root.querySelector<HTMLButtonElement>('[data-previous]');
  const next = root.querySelector<HTMLButtonElement>('[data-next]');
  const status = root.querySelector<HTMLElement>('[data-status]');
  const slides = [...track.children] as HTMLElement[];
  if (!previous || !next || !status) return;

  let current = 0;
  const show = (index: number) => {
    current = index;
    status.textContent = `${index + 1} de ${slides.length}`;
    previous.disabled = index === 0;
    next.disabled = index === slides.length - 1;
  };
  const go = (index: number) => {
    const target = Math.min(slides.length - 1, Math.max(0, index));
    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
    track.scrollTo({ left: slides[target]!.offsetLeft - slides[0]!.offsetLeft, behavior });
  };
  previous.addEventListener('click', () => go(current - 1));
  next.addEventListener('click', () => go(current + 1));

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) if (entry.isIntersecting) show(slides.indexOf(entry.target as HTMLElement));
    },
    { root: track, threshold: 0.6 },
  );
  slides.forEach((slide) => observer.observe(slide));
}
