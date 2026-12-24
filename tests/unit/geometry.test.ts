import type { BufferGeometry } from 'three';
import { expect, test } from 'vitest';
import { createAbutmentGeometry, createCrownGeometry, createScrewGeometry } from '../../src/scripts/implant/geometry.ts';

const finite = (g: BufferGeometry) =>
  ['position', 'normal'].every((name) => Array.from(g.getAttribute(name).array).every(Number.isFinite));

test.each([
  ['corona', createCrownGeometry('high')], ['corona ligera', createCrownGeometry('low')],
  ['implante', createScrewGeometry('high')], ['implante ligero', createScrewGeometry('low')],
  ['pilar', createAbutmentGeometry()],
])('%s no tiene coordenadas inválidas', (_n, geometry) => expect(finite(geometry)).toBe(true));

test.each([['corona', createCrownGeometry], ['implante', createScrewGeometry]])('%s ligera usa menos de un tercio de los vértices', (_n, create) => {
  const count = (d: 'low' | 'high') => create(d).getAttribute('position').count;
  expect(count('low')).toBeLessThan(count('high') / 3);
});
