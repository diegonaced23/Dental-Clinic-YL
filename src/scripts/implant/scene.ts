import {
  ACESFilmicToneMapping, Color, DirectionalLight, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial,
  MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, Vector3, WebGLRenderer,
} from 'three';
import { createAbutmentGeometry, createCrownGeometry, createScrewGeometry } from './geometry.ts';

export type ImplantScene = {
  /** 0: piezas separadas. 1: implante armado. */
  setProgress(p: number): void;
  resize(): void;
  start(): void;
  stop(): void;
  dispose(): void;
};

const NARROW = 761;
const clamp = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (t: number) => t * t * (3 - 2 * t);

/** Cuarto oscuro con cajas de luz: da reflejos largos y definidos, como en una foto de estudio. */
function createStudio(): Scene {
  const studio = new Scene();
  studio.background = new Color(0x0b0603);
  const lights: [color: number, power: number, w: number, h: number, x: number, y: number, z: number][] = [
    [0xfff0dc, 11, 2.2, 11, -7, 1, 3],
    [0xffb066, 9, 1.4, 10, 7, 0, -1],
    [0xffe2bd, 5, 7, 3, 0, 8, 2],
    [0xff9a4a, 2.2, 9, 3, 0, -7, 2],
    [0xffffff, 3, 0.7, 8, 4.5, 2, 6],
  ];
  for (const [color, power, w, h, x, y, z] of lights) {
    const material = new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power), side: DoubleSide });
    const box = new Mesh(new PlaneGeometry(w, h), material);
    box.position.set(x, y, z);
    box.lookAt(0, 0, 0);
    studio.add(box);
  }
  return studio;
}

/** `tags` va en orden: corona, pilar e implante. */
export function createImplantScene(canvas: HTMLCanvasElement, tags: HTMLElement[]): ImplantScene {
  const detail = innerWidth < NARROW ? 'low' : 'high';
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, detail === 'low' ? 1.75 : 2));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new Scene();
  const camera = new PerspectiveCamera(26, 1, 0.1, 60);
  camera.position.z = 14;
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(createStudio(), 0.015).texture;
  pmrem.dispose();
  const key = new DirectionalLight(0xfff1df, 1.3);
  key.position.set(-5, 4, 6);
  const rim = new DirectionalLight(0xffa050, 3.5);
  rim.position.set(5, 1, -5);
  scene.add(key, rim);

  const enamel = new MeshPhysicalMaterial({
    vertexColors: true, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 0.62,
  });
  const bronze = new MeshStandardMaterial({ color: 0xc68a58, metalness: 1, roughness: 0.24, side: DoubleSide });
  const darkBronze = new MeshStandardMaterial({ color: 0x8d6242, metalness: 1, roughness: 0.2, side: DoubleSide });
  const crown = new Mesh(createCrownGeometry(detail), enamel);
  const abutment = new Mesh(createAbutmentGeometry(), darkBronze);
  const screw = new Mesh(createScrewGeometry(detail), bronze);
  const parts = [crown, abutment, screw];
  const spinner = new Group().add(...parts);
  const holder = new Group().add(spinner);
  holder.rotation.set(0.13, 0, -0.07);
  scene.add(holder);

  let progress = 0;
  let pointer = 0;
  let width = 0;
  let height = 0;
  const onPointer = (event: PointerEvent) => (pointer = event.clientX / innerWidth - 0.5);
  addEventListener('pointermove', onPointer, { passive: true });

  const anchor = new Vector3();
  const TAG_Y = [0, 0.15, -1.4];
  const TAG_X = [1.2, 0.85, 0.8];

  function draw(time: number) {
    const apart = 1 - smooth(clamp(progress * 1.25));
    crown.position.y = 1.72 + apart * 0.62;
    abutment.position.y = 0.42 + apart * 0.08;
    screw.position.y = 0.06 - apart * 0.5;
    spinner.rotation.y = 0.4 + progress * 2.6 + (time / 1000) * 0.12;
    holder.rotation.y += (pointer * 0.45 - holder.rotation.y) * 0.05;
    renderer.render(scene, camera);

    tags.forEach((tag, i) => {
      parts[i]!.localToWorld(anchor.set(0, TAG_Y[i]!, 0));
      anchor.x += TAG_X[i]! * holder.scale.x;
      anchor.project(camera);
      tag.style.transform = `translate(${((anchor.x + 1) / 2) * width}px, ${((1 - anchor.y) / 2) * height}px)`;
      tag.style.opacity = String(clamp(apart * 2.2 - 0.5));
    });
  }

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const narrow = width < NARROW;
    holder.scale.setScalar(narrow ? 0.56 : 0.86);
    holder.position.set(narrow ? -0.4 : 0.55, narrow ? 1.05 : -0.08, 0);
    draw(performance.now());
  }
  resize();

  return {
    setProgress: (p) => void (progress = p),
    resize,
    start: () => renderer.setAnimationLoop(draw),
    stop: () => renderer.setAnimationLoop(null),
    dispose() {
      renderer.setAnimationLoop(null);
      removeEventListener('pointermove', onPointer);
      for (const part of parts) part.geometry.dispose();
      for (const material of [enamel, bronze, darkBronze]) material.dispose();
      scene.environment?.dispose();
      renderer.dispose();
    },
  };
}
