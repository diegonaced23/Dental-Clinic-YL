import { BufferAttribute, BufferGeometry, Color, Float32BufferAttribute, LatheGeometry, SphereGeometry, Vector2 } from 'three';

export type Detail = 'low' | 'high';

const clamp = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (t: number) => t * t * (3 - 2 * t);

/** Molar: una esfera deformada, con cuatro cúspides arriba y cuello estrecho abajo. */
export function createCrownGeometry(detail: Detail): BufferGeometry {
  const geometry = detail === 'high' ? new SphereGeometry(1, 180, 140) : new SphereGeometry(1, 90, 70);
  const position = geometry.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  const neck = new Color(0xffa24a);
  const enamel = new Color(0xfff6ea);
  const mixed = new Color();

  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const r = Math.min(1, Math.hypot(x, z)); // el redondeo puede dar algo más de 1 y producir NaN abajo
    const angle = Math.atan2(z, x);

    const squareness = Math.pow(Math.cos(angle) ** 4 + Math.sin(angle) ** 4, -0.25);
    let radius = Math.pow(r, 0.78) * (1 + (squareness - 1) * 0.55);
    if (y < 0) radius *= 1 - 0.36 * Math.pow(-y, 1.7);
    radius *= 1 - 0.028 * Math.cos(4 * angle) * smooth(clamp(y + 0.55));

    let height = y < 0 ? y * 1.12 : Math.sin((y * Math.PI) / 2) * 0.86;
    if (y > 0) {
      const cusp = 0.5 - 0.5 * Math.cos(4 * angle);
      height +=
        smooth(y) * (0.24 * cusp * Math.sin(Math.min(1, r * 1.2) * Math.PI) - 0.26 * Math.pow(1 - r, 1.4));
    }
    position.setXYZ(i, radius * 0.98 * Math.cos(angle), height, radius * 0.86 * Math.sin(angle));
    mixed.copy(neck).lerp(enamel, smooth(clamp((height + 1.15) / 0.95)));
    colors.set([mixed.r, mixed.g, mixed.b], i * 3);
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** Tornillo: un cilindro que se estrecha, con la rosca tallada en su superficie. */
export function createScrewGeometry(detail: Detail): BufferGeometry {
  const LENGTH = 3;
  const TURNS = 15;
  const [rows, columns] = detail === 'high' ? [1100, 120] : [480, 56];
  const positions: number[] = [];
  const indices: number[] = [];

  for (let j = 0; j <= rows; j++) {
    const t = j / rows;
    for (let i = 0; i <= columns; i++) {
      const angle = (i / columns) * Math.PI * 2;
      const phase = (((t * TURNS - angle / (Math.PI * 2)) % 1) + 1) % 1;
      const ridge = Math.max(0, 1 - Math.abs(phase - 0.5) / 0.33);
      const fade = smooth(clamp((t - 0.05) / 0.04)) * smooth(clamp((0.97 - t) / 0.06));
      let radius = 0.47 - 0.13 * t * t + 0.105 * Math.pow(ridge, 1.25) * fade;
      if (t > 0.93) radius *= Math.sqrt(Math.max(0, 1 - ((t - 0.93) / 0.07) ** 2));
      if (t < 0.004) radius *= t / 0.004;
      positions.push(Math.cos(angle) * radius, 0.1 - t * LENGTH, Math.sin(angle) * radius);
    }
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const a = j * (columns + 1) + i;
      const b = a + columns + 1;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function createAbutmentGeometry(): BufferGeometry {
  const profile = [[0, 0.72], [0.26, 0.72], [0.3, 0.68], [0.36, 0.2], [0.5, -0.02], [0.56, -0.1], [0.56, -0.2], [0.47, -0.28], [0, -0.28]];
  return new LatheGeometry(profile.map(([x, y]) => new Vector2(x, y)), 96);
}
