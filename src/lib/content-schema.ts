import { z } from 'astro/zod';

const photo = z.object({
  id: z.string(),
  file: z.string(),
  alt: z.string(),
  /** propia: del consultorio. banco: con licencia, se puede publicar. provisional: no se publica. */
  status: z.enum(['propia', 'banco', 'provisional']),
  credit: z.string().optional(),
});

const clinic = z.object({
  name: z.string(),
  provisional: z.boolean(),
  policyReviewed: z.boolean(),
  phone: z.string(),
  /** Canal para consultas sobre datos personales. */
  email: z.string(),
  address: z.string(),
  city: z.string(),
  hours: z.array(z.object({
      days: z.string(),
      time: z.string(),
      /** Formato de Schema.org para Google, por ejemplo "Mo-Fr 08:00-18:00". */
      schema: z.string().optional(),
    })),
  mapsUrl: z.string(),
  placeId: z.string(),
  whatsapp: z.string().optional(),
  social: z.array(z.object({ label: z.string(), url: z.url() })),
  policyVersion: z.string(),
});

const member = z.object({
  id: z.string(),
  name: z.string(),
  specialty: z.string(),
  bio: z.string(),
  photoId: z.string(),
  provisional: z.boolean(),
});

const testimonial = z.object({
  id: z.string(),
  quote: z.string(),
  author: z.string(),
  treatment: z.string(),
  /** true solo si el paciente autorizó publicar su testimonio. */
  authorized: z.boolean(),
  provisional: z.boolean(),
});

export const siteContentSchema = z.object({
  clinic,
  team: z.array(member),
  testimonials: z.array(testimonial),
  photos: z.array(photo),
});

export type SiteContent = z.infer<typeof siteContentSchema>;
export type Clinic = SiteContent['clinic'];
export type Member = SiteContent['team'][number];
export type Testimonial = SiteContent['testimonials'][number];
export type Photo = SiteContent['photos'][number];
