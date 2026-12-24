import type { Clinic } from './content-schema.ts';

export function buildDentistJsonLd(clinic: Clinic, siteUrl: string, imageUrl: string): Record<string, unknown> {
  const openingHours = clinic.hours.flatMap(({ schema }) => schema ?? []);
  const sameAs = clinic.social.map(({ url }) => url);
  return {
    '@context': 'https://schema.org',
    '@type': 'Dentist',
    name: clinic.name,
    url: siteUrl,
    image: imageUrl,
    telephone: clinic.phone,
    address: {
      '@type': 'PostalAddress',
      streetAddress: clinic.address,
      addressLocality: clinic.city,
      addressCountry: 'CO',
    },
    ...(openingHours.length > 0 && { openingHours }),
    ...(clinic.mapsUrl && { hasMap: clinic.mapsUrl }),
    ...(sameAs.length > 0 && { sameAs }),
  };
}
