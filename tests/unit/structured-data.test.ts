import { expect, test } from 'vitest';
import type { Clinic } from '../../src/lib/content-schema.ts';
import { buildDentistJsonLd } from '../../src/lib/structured-data.ts';

const clinic: Clinic = {
  name: 'YL Dental Clinic', legalName: 'YL S.A.S.', provisional: false, policyReviewed: true, phone: '+573001234567', email: 'a@b.co',
  address: 'Calle 1 # 2-3', city: 'Bogotá', hours: [{ days: 'Lunes a viernes', time: '8 a 6', schema: 'Mo-Fr 08:00-18:00' }],
  mapsUrl: 'https://maps.google.com/?cid=1', placeId: 'abc', social: [{ label: 'Instagram', url: 'https://instagram.com/yl' }], policyVersion: '1.0',
};

test('describe el consultorio', () => {
  expect(buildDentistJsonLd(clinic, 'https://yl.co/', 'https://yl.co/foto.jpg')).toEqual({
    '@context': 'https://schema.org', '@type': 'Dentist', name: 'YL Dental Clinic', url: 'https://yl.co/',
    image: 'https://yl.co/foto.jpg', telephone: '+573001234567',
    address: { '@type': 'PostalAddress', streetAddress: 'Calle 1 # 2-3', addressLocality: 'Bogotá', addressCountry: 'CO' },
    openingHours: ['Mo-Fr 08:00-18:00'], hasMap: 'https://maps.google.com/?cid=1', sameAs: ['https://instagram.com/yl'],
  });
});
test('omite lo que no hay y nunca publica calificaciones', () => {
  const data = buildDentistJsonLd({ ...clinic, hours: [{ days: 'L', time: '8' }], social: [], mapsUrl: '' }, 'https://yl.co/', 'https://yl.co/foto.jpg');
  for (const key of ['openingHours', 'sameAs', 'hasMap', 'aggregateRating']) expect(data).not.toHaveProperty(key);
});
