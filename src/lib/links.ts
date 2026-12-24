import type { Clinic } from './content-schema.ts';

export const telLink = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;

export function directionsLink({ address, city, placeId }: Clinic): string {
  const query = new URLSearchParams({ api: '1', destination: `${address}, ${city}` });
  if (placeId) query.set('destination_place_id', placeId);
  return `https://www.google.com/maps/dir/?${query}`;
}

export const NAV = [
  { href: '#tratamientos', label: 'Tratamientos' },
  { href: '#equipo', label: 'Equipo' },
  { href: '#pacientes', label: 'Pacientes' },
  { href: '#ubicacion', label: 'Ubicación' },
];

/** Ruta interna que respeta la subcarpeta donde se publique el sitio. */
export const path = (to = '') => `${import.meta.env.BASE_URL.replace(/\/$/, '')}/${to}`;
