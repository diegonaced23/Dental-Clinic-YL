import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

function hasWebGL(): boolean {
  try {
    return document.createElement('canvas').getContext('webgl2') !== null;
  } catch {
    return false;
  }
}

/**
 * Estados de la sección (data-state):
 * static: imagen fija con etiquetas. waiting: sección fija, aún sin 3D. live: escena 3D.
 */
export function mountImplant(section: HTMLElement): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !hasWebGL()) return;

  const canvas = section.querySelector('canvas')!;
  const tags = [...section.querySelectorAll<HTMLElement>('[data-tag]')];
  // La altura se fija desde el inicio: si cambiara al llegar, los enlaces a otras secciones caerían mal.
  section.dataset.state = 'waiting';

  const fallBack = () => {
    section.dataset.state = 'static';
    for (const tag of tags) tag.removeAttribute('style');
    ScrollTrigger.refresh();
  };

  const near = new IntersectionObserver(
    async ([entry]) => {
      if (!entry!.isIntersecting) return;
      near.disconnect();
      try {
        const { createImplantScene } = await import('./scene.ts');
        section.dataset.state = 'live';
        const scene = createImplantScene(canvas, tags);

        const state = { p: 0 };
        const tween = gsap.to(state, {
          p: 1,
          ease: 'none',
          onUpdate: () => scene.setProgress(state.p),
          scrollTrigger: { trigger: section, start: 'top top', end: 'bottom bottom', scrub: 0.6 },
        });
        const resizing = new ResizeObserver(() => scene.resize());
        resizing.observe(canvas);
        const visible = new IntersectionObserver(([e]) => (e!.isIntersecting ? scene.start() : scene.stop()));
        visible.observe(section);

        canvas.addEventListener('webglcontextlost', () => {
          resizing.disconnect();
          visible.disconnect();
          tween.scrollTrigger?.kill();
          tween.kill();
          scene.dispose();
          fallBack();
        }, { once: true });
      } catch {
        fallBack();
      }
    },
    { rootMargin: '800px' },
  );
  near.observe(section);
}
