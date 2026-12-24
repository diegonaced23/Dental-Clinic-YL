import { describe, expect, test } from 'vitest';
import { findEnvBlockers, findReleaseBlockers, visibleTestimonials, type SiteContent } from '../../src/lib/release.ts';

const valid = (): SiteContent => ({
  clinic: {
    name: 'YL Dental Clinic', legalName: 'YL S.A.S.', provisional: false, policyReviewed: true, phone: '+573001234567', email: 'a@b.co',
    address: 'Calle 1 # 2-3', city: 'Bogotá', hours: [{ days: 'Lunes a viernes', time: '8:00 a 18:00' }],
    mapsUrl: 'https://maps.google.com/?cid=1', placeId: 'abc', whatsapp: '573001234567', social: [], policyVersion: '1.0',
  },
  team: [{ id: 'ana', name: 'Ana', specialty: 'Ortodoncia', bio: 'Texto', photoId: 'foto-ana', provisional: false }],
  testimonials: [{ id: 't1', quote: 'Muy bien', author: 'Luz', treatment: 'Implantes', authorized: true, provisional: false }],
  photos: [
    { id: 'foto-ana', file: 'ana.jpg', alt: 'Ana', status: 'propia' },
    { id: 'portada', file: 'p.jpg', alt: 'Sonrisa', status: 'banco' },
  ],
});

describe('findReleaseBlockers', () => {
  test('acepta contenido listo, con fotos de banco fuera del equipo', () =>
    expect(findReleaseBlockers(valid())).toEqual([]));

  test('acepta que no haya testimonios', () =>
    expect(findReleaseBlockers({ ...valid(), testimonials: [] })).toEqual([]));

  const cases: [string, (c: SiteContent) => void, string][] = [
    ['datos del consultorio provisionales', (c) => { c.clinic.provisional = true; }, 'clinic'],
    ['política sin revisar', (c) => { c.clinic.policyReviewed = false; }, 'policyReviewed'],
    ['miembro provisional', (c) => { c.team[0]!.provisional = true; }, 'ana'],
    ['miembro con foto de banco', (c) => { c.photos[0]!.status = 'banco'; }, 'foto-ana'],
    ['testimonio sin autorización', (c) => { c.testimonials[0]!.authorized = false; }, 't1'],
    ['testimonio provisional', (c) => { c.testimonials[0]!.provisional = true; }, 't1'],
    ['foto provisional', (c) => { c.photos[1]!.status = 'provisional'; }, 'portada'],
    ['texto de muestra olvidado', (c) => { c.clinic.address = '[Dirección]'; }, 'clinic.address'],
    ['texto de muestra en una lista', (c) => { c.clinic.hours[0]!.time = '[Horario]'; }, 'clinic.hours.0.time'],
    ['nombre de muestra', (c) => { c.team[0]!.name = '[Nombre]'; }, 'team.0.name'],
    ['teléfono inválido', (c) => { c.clinic.phone = 'pendiente'; }, 'clinic.phone'],
    ['WhatsApp sin definir', (c) => { delete c.clinic.whatsapp; }, 'clinic.whatsapp'],
    ['WhatsApp sin indicativo', (c) => { c.clinic.whatsapp = '3001234567'; }, 'clinic.whatsapp'],
    ['correo inválido', (c) => { c.clinic.email = 'pendiente'; }, 'clinic.email'],
    ['versión en borrador', (c) => { c.clinic.policyVersion = 'borrador'; }, 'policyVersion'],
    ['ficha de Maps genérica', (c) => { c.clinic.mapsUrl = 'https://www.google.com/maps'; }, 'mapsUrl'],
    ['equipo vacío', (c) => { c.team = []; }, 'team'],
    ['más de 8 personas', (c) => { c.team = Array.from({ length: 9 }, (_, i) => ({ ...c.team[0]!, id: `m${i}` })); }, 'team'],
  ];
  test.each(cases)('bloquea: %s', (_name, change, mention) => {
    const content = valid();
    change(content);
    const blockers = findReleaseBlockers(content);
    expect(blockers).toHaveLength(1);
    expect(blockers[0]).toContain(mention);
  });
});

test('un testimonio real sin autorización nunca se muestra', () => {
  const t = valid().testimonials[0]!;
  const list = [t, { ...t, id: 'sin-permiso', authorized: false }, { ...t, id: 'muestra', authorized: false, provisional: true }];
  expect(visibleTestimonials(list).map((x) => x.id)).toEqual(['t1', 'muestra']);
});

const env = {
  SITE_URL: 'https://yldentalclinic.com', TURNSTILE_SITE_KEY: '0x4AAA', TURNSTILE_SECRET_KEY: '0x4BBB', RESEND_API_KEY: 're_abc',
  RESEND_API_URL: 'https://api.resend.com/emails', EMAIL_FROM: 'YL <citas@yldentalclinic.com>', CLINIC_EMAIL_TO: 'yl@gmail.com',
};
test('con la configuración real no hay pendientes', () => expect(findEnvBlockers(env)).toEqual([]));
test.each([
  ['SITE_URL', 'http://localhost:4321'], ['SITE_URL', 'yldentalclinic.com'],
  ['TURNSTILE_SITE_KEY', '1x00000000000000000000AA'], ['TURNSTILE_SECRET_KEY', '1x0000000000000000000000000000000AA'],
  ['RESEND_API_KEY', 'prueba'], ['RESEND_API_URL', 'http://localhost:4545/emails'],
  ['EMAIL_FROM', 'YL <citas@ejemplo.com>'], ['CLINIC_EMAIL_TO', 'prueba@ejemplo.com'], ['CLINIC_EMAIL_TO', undefined],
])('bloquea %s = %s', (name, value) => {
  const blockers = findEnvBlockers({ ...env, [name]: value });
  expect(blockers).toHaveLength(1);
  expect(blockers[0]).toContain(name);
});
