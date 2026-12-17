// Content collections. Artículos: docs/articulos.md (author guide), src/lib/articulos.ts (rendering).
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const lang = z.enum(['es', 'cy', 'en']);

const articulos = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/articulos' }),
  schema: z
    .object({
      title: z.string().min(1),
      autor: z.string().min(1),
      autorBio: z.string().optional(),
      fecha: z.coerce.date(),
      lang: lang.default('es'),
      resumen: z.string().min(1).max(300),
      portada: z.object({ src: z.string().startsWith('/articulos/'), alt: z.string() }).optional(),
      periodo: z
        .object({ desde: z.number().int(), hasta: z.number().int() })
        .refine((p) => p.desde <= p.hasta, { message: 'periodo: desde debe ser ≤ hasta' })
        .optional(),
      ediciones: z.array(z.object({ coleccion: z.string(), year: z.number().int() })).optional(),
      tags: z.array(z.string()).optional(),
      borrador: z.boolean().default(false),
      traducidoDe: lang.optional(),
    })
    .refine((d) => d.periodo || (d.ediciones && d.ediciones.length > 0), { message: 'hace falta periodo o ediciones' }),
});

// A festival page's written introduction (src/lib/festival-intro.ts): <slug>.md, translations <slug>.<lang>.md.
const festivales = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/festivales' }),
  schema: z.object({
    lang: z.enum(['es', 'cy', 'en', 'zh', 'it', 'fr', 'sv']).default('es'),
    traducidoDe: z.enum(['es', 'cy', 'en']).optional(),
  }),
});

export const collections = { articulos, festivales };
