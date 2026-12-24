# Sitio web de YL Dental Clinic: documento de diseño

Fecha: 2026-12-23. Estado: aprobado por el usuario el 2026-12-23.

Las decisiones marcadas **[Cliente]** las pidió o aprobó el usuario. Las marcadas **[Propuesta]** son del diseñador y se pueden corregir.

## 1. Intención

YL Dental Clinic quiere más visibilidad y una imagen más profesional, y atraer pacientes de **ortodoncia, diseño de sonrisa e implantes** [Cliente].

La acción principal del visitante es **solicitar una valoración** [Propuesta].

## 2. Objetivos, exclusiones y fracasos a evitar

**Objetivos**
- Una sola página moderna, con efectos y transiciones [Cliente].
- Mostrar servicios, equipo, testimonios, ubicación y reseñas de Google [Cliente].
- Recibir las solicitudes de cita en el Gmail del consultorio [Cliente].
- Cargar rápido en celular y aparecer bien en Google [Propuesta].

**Fuera de la primera versión**
- WhatsApp. El usuario lo pidió para más adelante [Cliente]. Se deja previsto (sección 6.4).
- Reserva automática con horarios libres. El paciente solicita y el consultorio confirma [Propuesta].
- Panel de administración, blog, pagos y otros idiomas [Propuesta].

**Sería un fracaso si**
- Se publican testimonios, cifras, nombres o reseñas inventados.
- Una solicitud de cita se pierde y el paciente cree que se envió.
- El 3D vuelve lenta la página o la rompe en un celular modesto.
- Se vuelve al estilo rechazado: bloques de color plano, letra gruesa y dientes 3D simples.

## 3. Referencia visual aprobada

La maqueta aprobada por el usuario es la fuente de verdad visual:
`docs/design/maqueta-aprobada.html`.

Referencias del usuario: dribbble.com/shots/25810246, 27890481 y 26119579. Sirven de inspiración; no se copian sus imágenes ni textos.

**Principios:** fotografía real de sonrisas, luz cálida y dramática, letra ligera, mucho aire y un 3D con luz de estudio.

**Colores**, tomados del logo salvo el café y los fondos:

| Nombre | Valor | Uso |
|---|---|---|
| Negro | `#0C0907` | Fondo oscuro y texto |
| Bronce | `#91745B` | Degradados y bordes |
| Dorado | `#D7B289` | Acentos sobre fondo oscuro |
| Champán | `#EFD9A4` | Botón principal y énfasis sobre fondo oscuro |
| Café | `#94683F` | Énfasis en títulos grandes sobre fondo claro |
| Arena | `#F3EBE1` | Fondo claro alterno |
| Blanco | `#FFFFFF` | Fondo base |

Dorado y champán no se usan para texto sobre fondo claro: el contraste es insuficiente.

**Tipografía:** Hanken Grotesk, servida desde el propio sitio. Títulos en peso 350 y textos en 400 a 600.

## 4. Estructura de la página

El orden de los tratamientos y de las secciones está aprobado [Cliente].

1. **Portada.** Foto de sonrisa a pantalla completa, título "Diseñamos la sonrisa que imaginas", botón "Agenda tu valoración". Al cargar, la foto se asienta y las líneas del título suben.
2. **Frase de presentación.** Las palabras se encienden con el scroll.
3. **Diseño de sonrisa.** Foto de perfil sobre negro, con desplazamiento suave.
4. **Implantes.** Sección fija mientras se hace scroll: corona, pilar e implante en 3D, con etiquetas, se arman al bajar.
5. **Ortodoncia.** Foto con brackets en tono cálido sobre fondo arena.
6. **Equipo.** Nombre, especialidad, foto y presentación corta. Admite de 1 a 8 personas; con más de una, se navega con botones y deslizando.
7. **Testimonios.** Uno a la vez, en letra grande, con navegación si hay varios.
8. **Ubicación.** Dirección, horario, mapa, "Cómo llegar" y "Reseñas en Google".
9. **Agenda.** Formulario de solicitud.
10. **Pie.** Logo, contacto, redes si existen y enlace a la política de privacidad.

La política de privacidad es una segunda página simple. Los enlaces "Consultar este tratamiento" llevan al formulario con ese tratamiento ya seleccionado.

## 5. Enfoques considerados

**A. Astro con JavaScript solo donde hace falta (elegido).** Entrega HTML listo, bueno para Google y para celular. El usuario propuso Astro [Cliente] y se le recomendó este stack.
A cambio, hay que coordinar a mano las animaciones entre secciones.

**B. SPA con React y Vite.** Cómoda para interfaces con mucho estado. Se descarta porque esta página casi no tiene estado, y cargaría más JavaScript y complicaría la aparición en Google.

**C. Constructor visual (Webflow o Framer).** El consultorio podría editar textos sin programador. Se descarta por el costo mensual y el menor control del 3D.

## 6. Cómo se construye

### 6.1 Stack [Propuesta]

| Parte | Elección | Motivo |
|---|---|---|
| Base | Astro 7, TypeScript, pnpm, Node 24 | Página estática con una función de servidor |
| Estilos | Tailwind CSS 4, con los colores como variables | Consistencia |
| 3D | Three.js directo | Hay una sola escena, así que React Three Fiber sobraría |
| Animación | GSAP con ScrollTrigger | Sección fija y animaciones por scroll |
| Formulario | Astro Actions con validación Zod | Validación en el servidor |
| Correo | Resend | 3.000 correos al mes y 100 al día gratis |
| Antispam | Campo trampa y Cloudflare Turnstile | Sin acertijos para el paciente |
| Hosting | Cloudflare Workers | Archivos estáticos gratis y 100.000 solicitudes diarias al servidor |

Esto cambia dos puntos del stack conversado al inicio: Three.js directo en lugar de React Three Fiber, y Cloudflare elegido entre las dos opciones de hosting.

### 6.2 Contenido

Textos, equipo, testimonios y datos del consultorio viven en archivos de contenido con esquema validado, separados de los componentes. Para cambiarlos hay que editar el archivo y publicar de nuevo.

Un testimonio solo se publica si su archivo indica que hay autorización del paciente. Los contenidos provisionales se marcan como tales, y la compilación de producción falla si queda alguno.

Cada foto tiene uno de tres estados [Propuesta]: **propia**, **banco aprobado** (con licencia, se puede publicar) o **provisional** (no se publica). En equipo y testimonios solo se aceptan fotos propias.

### 6.3 Solicitud de cita

**Campos:** nombre, teléfono, tratamiento (diseño de sonrisa, implantes, ortodoncia u otro), fecha preferida, horario (mañana o tarde) y aceptación de la política de privacidad. Todos obligatorios salvo la fecha. No se piden datos clínicos.

El teléfono se pide como "WhatsApp". Se aceptan celulares colombianos (10 dígitos que empiezan por 3, con o sin +57) y se normalizan a `+57`. También se aceptan números internacionales escritos con `+` [Propuesta].

**Flujo**
1. Se valida en el navegador y otra vez en el servidor.
2. El servidor revisa Turnstile y el campo trampa.
3. Resend envía el correo al Gmail del consultorio, con los datos ordenados y un enlace `wa.me` que abre el chat con ese paciente y un saludo prellenado.
4. El éxito se muestra **solo si Resend aceptó el correo**: "Recibimos tu solicitud. El consultorio te escribirá por WhatsApp para confirmar la hora."
5. Si falla, se conservan los datos escritos y se muestra el teléfono del consultorio.

El correo es el único registro: no hay base de datos. Los datos personales no se escriben en los registros del servidor.

El Gmail de destino y las claves van en variables de entorno.

### 6.4 WhatsApp, más adelante

El número es un dato de configuración opcional. Al llenarlo, aparece un botón que abre WhatsApp con un mensaje prellenado. Mientras esté vacío, no se muestra nada.

### 6.5 Google Maps y reseñas

- **Mapa:** Maps Embed API, gratuita y con clave restringida al dominio. Se carga al acercarse a la sección.
- **Reseñas, primera versión** [Propuesta]: enlace visible a la ficha de Google, donde están todas.
- **Reseñas dentro de la página, opcional:** la Places API entrega hasta 5 reseñas, se cobra en su nivel más alto y no permite guardar copias. Además exige mostrar autor, enlace y atribución de Google. Se agrega solo si el usuario acepta esas condiciones.

### 6.6 3D y rendimiento

- La escena se carga cuando la sección de implantes está cerca, y se detiene fuera de pantalla.
- Sin WebGL, o si falla la carga, se muestra una imagen fija del implante armado con las tres etiquetas.
- Con "reducir movimiento" activado, no hay sección fija ni animaciones, y todo el contenido queda visible.
- Las fotos se sirven optimizadas y en varios tamaños.
- Metas en celular: Lighthouse de 90 o más en rendimiento y 95 o más en accesibilidad y SEO; LCP menor de 2,5 s.

### 6.7 Accesibilidad y SEO

- Contraste WCAG AA, uso completo con teclado, etiquetas y errores de formulario anunciados.
- Título, descripción, imagen para compartir, mapa del sitio y datos estructurados de tipo `Dentist` con información real.

### 6.8 Pruebas

- **Unitarias:** validación del formulario, armado del correo y reglas de contenido.
- **De extremo a extremo (Playwright):** envío correcto, envío fallido, tratamiento preseleccionado, reducción de movimiento, ausencia de WebGL, y vistas de 390, 768 y 1440 px.
- **Manual antes de publicar:** una solicitud real que llegue al Gmail y una revisión en un iPhone y un Android.

## 7. Lo que debe entregar el consultorio

Nada de esto bloquea el inicio: se trabaja con contenido provisional. Sí bloquea la publicación.

- Logo en SVG, AI o PDF. El actual mide 400 × 254 px y tiene fondo gris.
- Dominio propio con acceso a su DNS. Resend lo exige para enviar correos.
- Gmail de destino, teléfono, dirección, horario y redes.
- Enlace a la ficha de Google Maps.
- Fotos, nombres, especialidades y presentación del equipo.
- Testimonios con autorización de cada paciente.
- Fotos de portada y tratamientos: idealmente propias, pero no bloquean la publicación. Se puede publicar con fotos de banco aprobadas, sin presentarlas como pacientes del consultorio. La portada de muestra sí se cambia por una más nítida.
- Política de tratamiento de datos personales según la ley colombiana (Ley 1581 de 2012), revisada por el consultorio o su asesor. El formulario pide autorización expresa con una casilla sin marcar, y el correo de aviso incluye la fecha, la hora y la versión de la política aceptada.

## 8. Respuestas del usuario

- **Contacto con el paciente:** por WhatsApp, escrito a mano por el personal del consultorio [Cliente].
- **País:** Colombia [Cliente].

## 9. A criterio de quien construya

Organización interna de componentes, curvas y duraciones exactas de animación, puntos de quiebre intermedios, formato de los archivos de contenido y detalle del modelo 3D, siempre que se respete la maqueta.
