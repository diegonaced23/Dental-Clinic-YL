import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export function initMotion(): void {
  const media = gsap.matchMedia();

  media.add('(prefers-reduced-motion: no-preference)', () => {
    for (const text of document.querySelectorAll<HTMLElement>('[data-reveal-words]')) {
      const words = [...text.querySelectorAll('span')];
      const light = (progress: number) =>
        words.forEach((word, i) => word.classList.toggle('dim', i / words.length >= progress));
      light(0);
      ScrollTrigger.create({
        trigger: text,
        start: 'top 82%',
        end: 'bottom 45%',
        onUpdate: (self) => light(self.progress),
        onRefresh: (self) => light(self.progress),
      });
    }
    return () => document.querySelectorAll('.dim').forEach((word) => word.classList.remove('dim'));
  });

  media.add('(prefers-reduced-motion: no-preference)', () => {
    const form = document.querySelector('[data-appointment]');
    if (!form) return;
    // Solo desplaza y aclara: los campos siguen siendo utilizables durante la entrada.
    gsap.from(form.children, {
      y: 36,
      opacity: 0,
      duration: 0.8,
      stagger: 0.07,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
      scrollTrigger: { trigger: form, start: 'top 95%', once: true },
    });
  });

  media.add('(prefers-reduced-motion: no-preference) and (min-width: 761px)', () => {
    for (const image of document.querySelectorAll<HTMLElement>('[data-parallax]')) {
      gsap.fromTo(
        image,
        { yPercent: -6 },
        { yPercent: 6, ease: 'none', scrollTrigger: { trigger: image.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } },
      );
    }
  });
}
