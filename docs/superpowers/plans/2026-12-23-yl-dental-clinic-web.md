# Sitio web de YL Dental Clinic: plan de implementación

> **Para agentes:** SUB-SKILL REQUERIDA: usar superpowers:subagent-driven-development o superpowers:executing-plans para ejecutar este plan tarea por tarea. Los pasos usan casillas (`- [ ]`).

**Objetivo:** construir la página única de YL Dental Clinic, con 3D, solicitud de citas por correo y contacto posterior por WhatsApp.

**Arquitectura:** Astro genera la página como HTML estático. El JavaScript del navegador se limita a animaciones, carruseles, formulario y la escena 3D. Una sola función de servidor (Astro Action) valida la solicitud, comprueba Turnstile y envía el correo; su lógica vive en funciones puras con dependencias inyectadas.

**Stack:** Astro 7, TypeScript, Tailwind CSS 4, GSAP y ScrollTrigger, Three.js, Zod, Resend (API HTTP), Turnstile, `@astrojs/cloudflare` 15, Vitest, Playwright.

**Especificación:** `docs/superpowers/specs/2026-12-23-yl-dental-clinic-web-design.md`

**Maqueta aprobada:** `docs/design/maqueta-aprobada.html`. Es la fuente de verdad para textos, composición, estilos y movimiento.

## Restricciones globales

- **Sin commits ni push.** El usuario los prohíbe salvo petición explícita en el mismo mensaje. Cada tarea termina en un punto de control con pruebas en verde. Si el usuario los pide, el mensaje no lleva `Co-Authored-By`.
- Node 24, pnpm. TypeScript en modo `strict`.
- Todo el texto visible en español, con tildes correctas.
- Colores: negro `#0C0907`, bronce `#91745B`, dorado `#D7B289`, champán `#EFD9A4`, café `#94683F`, arena `#F3EBE1`, blanco `#FFFFFF`. Dorado y champán nunca como texto sobre fondo claro.
- Tipografía: Hanken Grotesk servida desde el sitio. Títulos en peso 350, textos de 400 a 600.
- Nunca inventar testimonios, cifras, nombres ni reseñas.
- Nunca mostrar éxito si Resend no aceptó el correo. Nunca escribir datos personales en los registros.
- Con `prefers-reduced-motion`, todo el contenido queda visible, sin sección fija ni animaciones.
- Metas en celular: Lighthouse 90+ en rendimiento, 95+ en accesibilidad y SEO; LCP menor de 2,5 s.

## Foco de revisión

1. **Doble toque en "Solicitar cita":** llega un solo correo. (Tareas 4 y 5)
2. **Teléfono escrito de muchas formas** (`300 123 4567`, `57300…`, `+57 300-…`): se acepta y se normaliza. (Tarea 3)
3. **HTML o saltos de línea en el nombre:** aparecen como texto y no alteran el correo ni su asunto. (Tarea 4)
4. **Formulario abierto más de 5 minutos:** Turnstile vence; se renueva sin perder lo escrito. (Tarea 5)
5. **Fecha pasada, o de noche en Colombia:** "hoy" se calcula en `America/Bogota`, no en UTC. (Tarea 3)

## Estructura de archivos

```
astro.config.mjs            adaptador, fuente, variables de entorno
scripts/check-release.ts    bloquea la publicación con contenido provisional
src/data/                   clinic.json, team.json, testimonials.json, photos.json
src/assets/                 logo y fotos
src/lib/content.ts          esquemas y lectura de src/data
src/lib/release.ts          reglas de publicación
src/lib/appointment/        schema.ts, email.ts, submit.ts, services.ts
src/actions/index.ts        Action "requestAppointment"
src/layouts/Base.astro      head, fuente, metadatos
src/components/             un archivo por sección, más Button y Carousel
src/scripts/                motion.ts, carousel.ts, appointment-form.ts
src/scripts/implant/        geometry.ts, scene.ts, mount.ts
src/pages/                  index.astro, privacidad.astro, 404.astro
tests/unit/  tests/e2e/
```

---

### Tarea 1: Base del proyecto y prueba del servidor

**Archivos:** crear `package.json`, `astro.config.mjs`, `tsconfig.json`, `.gitignore`, `.env.example`, `vitest.config.ts`, `playwright.config.ts`, `src/styles/global.css`, `src/layouts/Base.astro`, `src/pages/index.astro`, `src/actions/index.ts`, `tests/e2e/smoke.spec.ts`.

**Produce:**
- `Base.astro` con props `{ title: string; description: string; image?: string }`.
- Utilidades de Tailwind `ink`, `bronze`, `gold`, `champagne`, `coffee`, `sand` y `font-sans`.
- Scripts: `dev`, `build`, `preview`, `check`, `test`, `test:e2e`.
- Variables con `astro:env`: servidor y secretas `RESEND_API_KEY`, `TURNSTILE_SECRET_KEY`, `CLINIC_EMAIL_TO`, `EMAIL_FROM`; servidor y pública `RESEND_API_URL` (por defecto `https://api.resend.com/emails`); cliente y públicas `TURNSTILE_SITE_KEY` y `MAPS_EMBED_KEY` (opcional).

- [ ] **Paso 1:** crear los archivos a mano. La carpeta ya contiene `Logo.png`, `docs/` y `.superpowers/`, que no se tocan. Instalar `astro @astrojs/cloudflare @astrojs/sitemap tailwindcss @tailwindcss/vite three gsap` y, para desarrollo, `cf typescript @astrojs/check @types/three vitest @playwright/test @axe-core/playwright`.
- [ ] **Paso 2:** configurar `adapter: cloudflare({ imageService: 'compile' })`, `session: false`, y la fuente con `fontProviders.fontsource()`, `weights: ['300 700']` y `cssVariable: '--font-hanken'`. En `.gitignore`: `node_modules`, `dist`, `.astro`, `.env*` salvo `.env.example`, `.dev.vars`, `.secrets`, `.superpowers`, `.playwright-mcp`, `test-results`, `playwright-report`.
- [ ] **Paso 3:** escribir la prueba de humo con una Action temporal `ping` que devuelve `"pong"`, llamada desde un script de `index.astro` **prerenderizado**:

```ts
test('una página estática puede llamar a la Action', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('ping')).toHaveText('pong');
});
```

- [ ] **Paso 4:** ejecutar `pnpm build && pnpm test:e2e` con Playwright apuntando a `astro preview`. Esperado: PASA. La documentación no confirma este caso, por eso se prueba primero. Si falla, reemplazar la Action por `src/pages/api/cita.ts` con `prerender = false`, conservar las interfaces de la Tarea 4 y anotar el cambio en la especificación.
- [ ] **Paso 5:** quitar `ping` y su prueba. `pnpm check && pnpm build` debe terminar sin errores. Punto de control.

### Tarea 2: Contenido validado y bloqueo de publicación

**Archivos:** crear `src/data/*.json`, `src/lib/content.ts`, `src/lib/release.ts`, `scripts/check-release.ts`, `src/assets/`, `tests/unit/release.test.ts`.

**Produce:**

```ts
type PhotoStatus = 'propia' | 'banco' | 'provisional';
type Photo = { id: string; file: string; alt: string; status: PhotoStatus; credit?: string };
type Clinic = { name: string; provisional: boolean; phone: string; address: string; city: string;
  hours: { days: string; time: string }[]; mapsUrl: string; placeId: string;
  whatsapp?: string; social: { label: string; url: string }[]; policyVersion: string };
type Member = { id: string; name: string; specialty: string; bio: string; photoId: string; provisional: boolean };
type Testimonial = { id: string; quote: string; author: string; treatment: string; authorized: boolean; provisional: boolean };
type SiteContent = { clinic: Clinic; team: Member[]; testimonials: Testimonial[]; photos: Photo[] };
const content: SiteContent;                                    // content.ts
function photo(id: string): Photo & { src: ImageMetadata };    // content.ts
function findReleaseBlockers(c: SiteContent): string[];        // release.ts
```

- [ ] **Paso 1:** escribir pruebas de `findReleaseBlockers`, partiendo de un contenido válido que devuelve `[]`. Cada caso devuelve exactamente un mensaje que incluye el `id` o campo:
  - `clinic.provisional: true`
  - un miembro provisional
  - un miembro cuya foto es `banco`
  - un testimonio con `authorized: false`
  - una foto usada con estado `provisional`
  - un equipo vacío o de más de 8 personas
  - Una foto `banco` fuera del equipo **no** bloquea, y cero testimonios tampoco.
- [ ] **Paso 2:** ejecutar `pnpm test`. Esperado: FALLA porque el módulo no existe.
- [ ] **Paso 3:** implementar. `release.ts` no importa nada de Astro, para poder ejecutarse con Node.
- [ ] **Paso 4:** descargar a `src/assets/photos/` las cuatro fotos de la maqueta y registrarlas en `photos.json` con crédito. Portada (`1489278353717`) como `provisional`, porque los dientes salen desenfocados. Sonrisa (`1661438818937`) y ortodoncia (`1597780429637`) como `banco`. Equipo (`1588776813941`) como `provisional`. Generar con la función `variant()` de `.superpowers/brainstorm/12459-1798045658/src/v3.py` las versiones clara y oscura del logo.
- [ ] **Paso 5:** llenar los datos con textos provisionales entre corchetes y `provisional: true`.
- [ ] **Paso 6:** crear los scripts `release` (`node scripts/check-release.ts && astro build`) y `deploy` (`pnpm release` y luego el comando de `cf`). Ejecutar `pnpm release`. Esperado: termina con código 1 y lista los pendientes. `pnpm test`: PASA. Punto de control.

### Tarea 3: Validación de la solicitud

**Archivos:** crear `src/lib/appointment/schema.ts`, `tests/unit/schema.test.ts`.

**Produce:**

```ts
const TREATMENTS = { sonrisa: 'Diseño de sonrisa', implantes: 'Implantes', ortodoncia: 'Ortodoncia', otro: 'Otro' };
const SLOTS = { manana: 'Mañana', tarde: 'Tarde' };
function normalizePhone(raw: string): string | null;
function todayInBogota(now: Date): string;                     // 'AAAA-MM-DD'
function appointmentSchema(now: () => Date): ZodType<AppointmentInput>;
type AppointmentInput = { name: string; phone: string; treatment: keyof typeof TREATMENTS;
  date?: string; slot: keyof typeof SLOTS; consent: true; website: string; token: string; requestId: string };
```

- [ ] **Paso 1:** escribir las pruebas:

```ts
test.each([
  ['300 123 4567', '+573001234567'], ['(300) 123-4567', '+573001234567'],
  ['573001234567', '+573001234567'], ['+57 300-123-4567', '+573001234567'],
  ['+1 305 555 0100', '+13055550100'],
  ['6011234567', null], ['300123456', null], ['hola', null], ['', null],
])('normaliza %s', (raw, out) => expect(normalizePhone(raw)).toBe(out));

test('a las 8 p. m. en Bogotá sigue siendo el mismo día', () =>
  expect(todayInBogota(new Date('2027-01-16T01:00:00Z'))).toBe('2027-01-15'));
```

  Para el esquema: acepta hoy, una fecha futura y una fecha vacía. Rechaza ayer, nombre de menos de 2 o más de 80 caracteres, `consent: false`, un tratamiento desconocido y un `requestId` que no sea UUID. El teléfono sale normalizado. Los mensajes son "Escribe tu nombre.", "Escribe un número de WhatsApp válido, por ejemplo 300 123 4567.", "Elige una fecha a partir de hoy." y "Necesitamos tu autorización para contactarte."
- [ ] **Paso 2:** `pnpm test`: FALLA. Implementar. `pnpm test`: PASA. Punto de control.

### Tarea 4: Correo y envío

**Archivos:** crear `src/lib/whatsapp.ts`, `src/lib/appointment/email.ts`, `submit.ts`, `services.ts`, `tests/unit/email.test.ts`, `submit.test.ts`, `services.test.ts`.

**Consume:** `AppointmentInput`, `TREATMENTS`, `SLOTS` (Tarea 3).

**Produce:**

```ts
type EmailMessage = { subject: string; html: string; text: string };
function buildAppointmentEmail(i: AppointmentInput, m: { receivedAt: Date; policyVersion: string }): EmailMessage;
type Deps = { verifyHuman(token: string): Promise<boolean>;
  sendEmail(msg: EmailMessage, idempotencyKey: string): Promise<boolean>; now(): Date; policyVersion: string };
type SubmitResult = { ok: true } | { ok: false; reason: 'human' | 'email' };
function submitAppointment(i: AppointmentInput, d: Deps): Promise<SubmitResult>;
function createServices(env: { resendKey: string; resendUrl: string; from: string; to: string;
  turnstileSecret: string }, fetchFn?: typeof fetch): Pick<Deps, 'verifyHuman' | 'sendEmail'>;
```

- [ ] **Paso 1:** pruebas del correo:
  - Asunto `Nueva solicitud: Implantes, Ana Pérez`, sin saltos de línea aunque el nombre los traiga.
  - `<b>Ana</b>` aparece escapado en el HTML.
  - Contiene `https://wa.me/573001234567?text=` seguido de `encodeURIComponent('Hola Ana, te escribimos de YL Dental Clinic por tu solicitud de valoración.')`. El saludo usa solo la primera palabra del nombre.
  - Sin fecha, muestra "Sin preferencia".
  - Incluye fecha y hora de Bogotá y la versión de la política aceptada.
- [ ] **Paso 2:** pruebas de `submitAppointment`:
  - Camino correcto: `{ ok: true }` y `sendEmail` recibe `requestId` como clave.
  - Campo trampa lleno o Turnstile rechazado: `reason: 'human'`, sin enviar correo. No se finge éxito, porque el autocompletado de una persona real también podría llenar el campo.
  - `sendEmail` devuelve `false` o lanza un error: `reason: 'email'`.
- [ ] **Paso 3:** pruebas de `createServices` con `fetch` simulado:
  - Turnstile: POST a `https://challenges.cloudflare.com/turnstile/v0/siteverify` con `secret` y `response`.
  - Resend: cabeceras `Authorization: Bearer …` e `Idempotency-Key`, y cuerpo con `from`, `to`, `subject`, `html` y `text`.
  - Respuesta que no sea 2xx, error de red o más de 8 segundos: `false`.
- [ ] **Paso 4:** `pnpm test`: FALLA. Implementar. `pnpm test`: PASA. Confirmar con una búsqueda que no hay `console.*` en `src/lib/appointment`. Punto de control.

### Tarea 5: Action y formulario

**Archivos:** crear `src/actions/index.ts`, `src/components/Appointment.astro`, `src/scripts/appointment-form.ts`, `tests/e2e/mock-resend.ts`, `tests/e2e/appointment.spec.ts`; modificar `src/pages/index.astro`.

**Consume:** Tareas 3 y 4, y `content.clinic` (Tarea 2).

**Produce:** `actions.requestAppointment(input)`, que devuelve `SubmitResult`; sección `#cita`; enlaces con `data-treatment="sonrisa|implantes|ortodoncia"` que preseleccionan el tratamiento.

- [ ] **Paso 1:** crear un servidor simulado de Resend en el puerto 4545. Guarda los correos por `Idempotency-Key`, responde 500 si el asunto contiene `FALLA` y expone `GET /sent`. Playwright arranca la vista previa con `RESEND_API_URL=http://localhost:4545/emails` y las claves de prueba de Turnstile (`1x00000000000000000000AA` y `1x0000000000000000000000000000000AA`).
- [ ] **Paso 2:** escribir las pruebas de extremo a extremo:
  - Envío correcto: aparece "Recibimos tu solicitud. El consultorio te escribirá por WhatsApp para confirmar la hora." y hay 1 correo.
  - Doble clic: 1 correo.
  - Nombre `FALLA`: se ve el error con el teléfono del consultorio, los campos conservan sus valores y un segundo intento obtiene un token nuevo.
  - Envío vacío: mensajes junto a cada campo con `aria-describedby`, y foco en el primero con error.
  - Un clic en un enlace con `data-treatment="implantes"` deja "Implantes" seleccionado.
  - La casilla de autorización empieza sin marcar y enlaza a `/privacidad`.
- [ ] **Paso 3:** `pnpm test:e2e`: FALLA.
- [ ] **Paso 4:** implementar la Action y el formulario con el estilo de la maqueta. El campo de teléfono se llama "WhatsApp". `requestId` se genera con `crypto.randomUUID()` y se conserva mientras no cambien los datos. El botón se deshabilita durante el envío. Turnstile usa `refresh-expired: 'auto'` y se reinicia tras cada fallo. Si su script no carga, se muestra el teléfono.
- [ ] **Paso 5:** `pnpm test:e2e`: PASA. Punto de control.

### Tarea 6: Portada, frase de presentación y movimiento base

**Archivos:** crear `src/components/Header.astro`, `Hero.astro`, `Statement.astro`, `Footer.astro`, `Button.astro`, `src/scripts/motion.ts`, `tests/e2e/page.spec.ts`; modificar `index.astro`.

**Produce:** `initMotion(): void`, que registra ScrollTrigger dentro de `gsap.matchMedia()` y reconoce `data-parallax` (±6 %, solo desde 761 px) y `data-reveal-words`. `Button.astro` con props `{ href?: string; variant: 'solid' | 'link'; treatment?: string }`.

- [ ] **Paso 1:** pruebas: hay un solo `h1`, "Diseñamos la sonrisa que imaginas". Con movimiento reducido, todas las palabras de la frase tienen el color final. Sin JavaScript, el título y la frase son visibles. No hay desplazamiento horizontal a 390, 768 y 1440 px. Con `clinic.whatsapp` vacío no existe ningún enlace a `wa.me` en la página; una prueba unitaria de `whatsappLink(phone: string, message: string): string` (en `src/lib/whatsapp.ts`, que también usa el correo) cubre el caso con número.
- [ ] **Paso 2:** `pnpm test:e2e`: FALLA. Implementar según la maqueta. La foto de portada va con `loading="eager"` y `fetchpriority="high"`. En celular, la maqueta oculta el menú; aquí se agrega un botón de menú accesible que se cierra con Escape. El pie muestra teléfono, redes y privacidad. El botón de WhatsApp se dibuja solo si existe `clinic.whatsapp`.
- [ ] **Paso 3:** `pnpm test:e2e`: PASA. Comparar capturas de 390 y 1440 px con la maqueta. Punto de control.

### Tarea 7: Diseño de sonrisa y ortodoncia

**Archivos:** crear `src/components/SmileDesign.astro`, `Orthodontics.astro`; modificar `index.astro` y `tests/e2e/page.spec.ts`.

**Consume:** `photo()`, `Button` y `data-parallax`.

- [ ] **Paso 1:** pruebas: los `h2` aparecen en el orden sonrisa, implantes, ortodoncia (el de implantes se completa en la Tarea 8). Cada enlace "Consultar este tratamiento" preselecciona el suyo.
- [ ] **Paso 2:** implementar según la maqueta. A 1440 px, el texto de sonrisa no tapa los dientes. Ejecutar las pruebas y comparar capturas. Punto de control.

### Tarea 8: Implante en 3D

**Archivos:** crear `src/components/Implant.astro`, `src/scripts/implant/geometry.ts`, `scene.ts`, `mount.ts`, `src/assets/implant-fallback.webp`, `tests/unit/geometry.test.ts`, `tests/e2e/implant.spec.ts`.

**Produce:**

```ts
function createCrownGeometry(detail: 'low' | 'high'): BufferGeometry;
function createScrewGeometry(detail: 'low' | 'high'): BufferGeometry;
function createAbutmentGeometry(): BufferGeometry;
type ImplantScene = { setProgress(p: number): void; resize(): void; start(): void; stop(): void; dispose(): void };
function createImplantScene(canvas: HTMLCanvasElement, tags: HTMLElement[]): ImplantScene;
function mountImplant(section: HTMLElement): void;
```

- [ ] **Paso 1:** pruebas unitarias: ninguna geometría contiene `NaN` (ya ocurrió en un boceto), y `low` tiene menos de un tercio de los vértices de `high`.
- [ ] **Paso 2:** pruebas de extremo a extremo:
  - Three.js no se descarga hasta acercarse a la sección.
  - Con WebGL desactivado se ve la imagen fija con las tres etiquetas.
  - Con movimiento reducido, la sección no queda fija y muestra la imagen con etiquetas.
  - Al final del recorrido, las etiquetas están ocultas y el texto sigue visible.
- [ ] **Paso 3:** `pnpm test && pnpm test:e2e`: FALLA.
- [ ] **Paso 4:** pasar la escena de la maqueta a los tres módulos, con las mismas luces, materiales, posiciones y textos. ScrollTrigger entrega el progreso con `scrub: 0.6` sobre una sección de 260 vh. `mountImplant` usa `IntersectionObserver` con margen de 800 px, importa `scene.ts` de forma dinámica y usa `low` por debajo de 761 px. Se detiene fuera de pantalla y vuelve a la imagen si se pierde el contexto WebGL.
- [ ] **Paso 5:** generar `implant-fallback.webp` desde la propia escena, armada y con fondo transparente.
- [ ] **Paso 6:** ejecutar las pruebas: PASA. Comparar con la maqueta al inicio, a la mitad y al final. Punto de control.

### Tarea 9: Equipo, testimonios y ubicación

**Archivos:** crear `src/components/Carousel.astro`, `Team.astro`, `Testimonials.astro`, `Location.astro`, `src/scripts/carousel.ts`, `tests/e2e/sections.spec.ts`.

**Produce:** `Carousel.astro` con props `{ label: string; count: number }` y desplazamiento nativo con `scroll-snap`.

- [ ] **Paso 1:** pruebas:
  - Con una persona no hay botones; con tres, "Siguiente" avanza y el contador dice "2 de 3".
  - El carrusel funciona con teclado.
  - Sin testimonios autorizados, la sección no aparece ni en la página ni en el menú.
  - El mapa no se solicita hasta acercarse. Sin `MAPS_EMBED_KEY`, quedan la dirección y los enlaces "Cómo llegar" y "Reseñas en Google".
- [ ] **Paso 2:** `pnpm test:e2e`: FALLA. Implementar según la maqueta. El `iframe` usa Maps Embed API en modo `place` con `q=place_id:…` y título "Mapa de YL Dental Clinic".
- [ ] **Paso 3:** `pnpm test:e2e`: PASA. Punto de control.

### Tarea 10: Privacidad, SEO y 404

**Archivos:** crear `src/pages/privacidad.astro`, `src/pages/404.astro`, `src/lib/structured-data.ts`, `public/robots.txt`, íconos, imagen para compartir de 1200 × 630 y `tests/unit/structured-data.test.ts`.

**Produce:** `buildDentistJsonLd(c: Clinic, siteUrl: string): Record<string, unknown>`.

- [ ] **Paso 1:** pruebas: el tipo es `Dentist`, con teléfono, dirección, horario y país `CO`. Omite los campos vacíos y nunca incluye `aggregateRating`.
- [ ] **Paso 2:** implementar. La política es un borrador basado en la Ley 1581 de 2012: responsable, datos recogidos, finalidad, derechos del titular, canal de consultas y versión. Lleva una marca de borrador que `findReleaseBlockers` detecta con el nuevo campo `clinic.policyReviewed: boolean`; agregar su prueba en `release.test.ts`.
- [ ] **Paso 3:** `pnpm test && pnpm check`: PASA. Punto de control.

### Tarea 11: Calidad final y guía de publicación

**Archivos:** crear `tests/e2e/a11y.spec.ts`, `README.md`.

- [ ] **Paso 1:** ejecutar axe sobre la portada, el formulario con errores y `/privacidad`: sin problemas serios ni críticos. Recorrer la página completa solo con teclado.
- [ ] **Paso 2:** ejecutar Lighthouse en modo celular sobre la vista previa y corregir hasta cumplir las metas. Registrar los resultados reales en el README.
- [ ] **Paso 3:** escribir el README en español: cómo iniciar, cómo editar textos, equipo y testimonios, cómo activar WhatsApp, qué variables se necesitan, cómo verificar el dominio en Resend y cómo restringir la clave de Maps.
- [ ] **Paso 4:** verificar en la documentación vigente el comando de publicación de `cf` y completar el script `deploy`. **No publicar:** requiere las cuentas y la autorización del usuario.
- [ ] **Paso 5:** ejecutar `pnpm check && pnpm test && pnpm build && pnpm test:e2e`: todo PASA. `pnpm release` sigue fallando y su lista coincide con los pendientes del consultorio.

## Después del plan, con el usuario

- Recibir el material del consultorio (sección 7 de la especificación) y dejar `pnpm release` sin pendientes.
- Enviar una solicitud real al Gmail y probar en un iPhone y un Android.
- Publicar en el dominio.
