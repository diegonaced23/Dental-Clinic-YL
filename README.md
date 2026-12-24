# YL Dental Clinic

Página web del consultorio: diseño de sonrisa, implantes y ortodoncia, con solicitud de citas que llega al Gmail.
Hecha con Astro, Tailwind CSS, GSAP y Three.js. Se aloja en Cloudflare.

## Iniciar

Requiere Node 24 y pnpm.

```bash
pnpm install
cp .env.example .env
cp .dev.vars.example .dev.vars
pnpm dev
```

En desarrollo no se envían correos reales. Para probar el formulario, inicia además el simulador:
`node tests/e2e/mock-resend.ts`. Lo recibido se ve en <http://localhost:4545/sent>.

## Editar el contenido

| Qué | Dónde |
| --- | --- |
| Teléfono, dirección, horario, redes, WhatsApp | `src/data/clinic.json` |
| Equipo (de 1 a 8 personas) | `src/data/team.json` |
| Testimonios | `src/data/testimonials.json` |
| Fotos | archivo en `src/assets/photos/` y ficha en `src/data/photos.json` |
| Textos de cada sección | `src/components/` |
| Política de datos | `src/pages/privacidad.astro` |

- Al poner datos reales, cambia `provisional` a `false`. En las fotos propias, usa `"status": "propia"`.
- Un testimonio solo se publica con `"authorized": true`. Guarda la autorización escrita del paciente.
- Si cambias la política, cambia también `policyVersion`. `policyReviewed` pasa a `true` cuando el consultorio la apruebe.
- En cada horario, `schema` es opcional y le sirve a Google. Ejemplo: `"Mo-Fr 08:00-18:00"`.

### Activar el botón de WhatsApp

En `src/data/clinic.json` agrega el número con indicativo y sin espacios: `"whatsapp": "573001234567"`.

## Publicar

`pnpm release` dice qué falta y no deja continuar mientras haya datos de muestra o claves de prueba.

1. **Dominio.** Compra el dominio y agrégalo a Cloudflare.
2. **Resend.** Crea la cuenta, agrega el dominio y copia en Cloudflare los registros DNS que indique. Sin un dominio verificado no se puede escribir al Gmail del consultorio.
3. **Turnstile.** En Cloudflare crea un widget para el dominio. Da una clave pública y una secreta.
4. **Google Maps (opcional).** En Google Cloud activa *Maps Embed API* y crea una clave. Restríngela a tu dominio (sitios web) y a esa única API. Escribe el `placeId` del consultorio en `clinic.json`.
5. **Valores públicos**, en `.env`: `SITE_URL` (con `https://`), `TURNSTILE_SITE_KEY` y `MAPS_EMBED_KEY`.
6. **Valores secretos**, en `.secrets.production`, con los mismos nombres de `.dev.vars.example`. `RESEND_API_URL` es `https://api.resend.com/emails`. Git ignora este archivo: no lo compartas.
7. `pnpm exec cf auth login` y luego `pnpm deploy:web`.
8. Conecta el dominio al Worker `yl-dental-clinic` en el panel de Cloudflare.
9. Envía una solicitud de prueba y confirma que llega al Gmail, también en la carpeta de spam.

## Comprobaciones

```bash
pnpm check      # tipos
pnpm test       # pruebas unitarias
pnpm build:test && pnpm test:e2e   # pruebas en el navegador, con claves de prueba
```

`pnpm render-images` regenera la imagen de respaldo del implante (con `pnpm preview` abierto). La de compartir en redes sale sola de la foto de portada.

Lighthouse, celular, 23 de diciembre de 2026, sobre la vista previa local: rendimiento entre 94 y 100, accesibilidad 100, buenas prácticas 100,
LCP 1,2 s. SEO marca 69 porque la página lleva `noindex` mientras tenga datos de muestra; es la única comprobación de SEO que falla.
