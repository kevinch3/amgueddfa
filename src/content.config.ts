// Content collections. Artículos: docs/articulos.md (author guide), src/lib/articulos.ts (rendering).
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { CAMPOS_ARTICULO } from './lib/articulos';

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
      portada: z.object({ src: z.string().startsWith('/articulos/'), alt: z.string(), pie: z.string().optional(), enlace: z.string().startsWith('/').optional() }).optional(),
      periodo: z
        .object({ desde: z.number().int(), hasta: z.number().int() })
        .refine((p) => p.desde <= p.hasta, { message: 'periodo: desde debe ser ≤ hasta' })
        .optional(),
      ediciones: z.array(z.object({ coleccion: z.string(), year: z.number().int() })).optional(),
      // Facts and winners of an edition, written once: cards in the text ([[datos:…]], [[ganadores:…]]),
      // the edition page's winners, and the facts batch (scripts/articulo_hechos.mjs).
      datos: z.array(z.object({
        coleccion: z.string(),
        year: z.number().int(),
        fuente: z.string().min(1).max(200),
        hechos: z.array(z.object({
          campo: z.enum(CAMPOS_ARTICULO), valor: z.string().min(1).max(500), etiqueta: z.string().min(1).optional(),
        }).refine((h) => (h.campo === 'other') === Boolean(h.etiqueta), { message: 'etiqueta: solo con campo other, y ahí es obligatoria' })
          .refine((h) => !h.campo.endsWith('_date') || /^\d{4}-\d{2}-\d{2}$/.test(h.valor), { message: 'fecha: "AAAA-MM-DD", entre comillas' })).default([]),
        ganadores: z.array(z.object({
          grupo: z.string().min(1),
          premios: z.array(z.object({ premio: z.string().min(1), ganador: z.string().min(1) })).min(1),
        })).default([]),
      })).optional(),
      tags: z.array(z.string()).optional(),
      borrador: z.boolean().default(false),
      traducidoDe: lang.optional(),
    })
    .refine((d) => d.periodo || d.ediciones?.length || d.datos?.length, { message: 'hace falta periodo, ediciones o datos' }),
});

// A festival page's written introduction (src/lib/festival-intro.ts): <slug>.md, translations <slug>.<lang>.md.
const festivales = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/festivales' }),
  schema: z.object({
    lang: z.enum(['es', 'cy', 'en', 'zh']).default('es'),
    traducidoDe: z.enum(['es', 'cy', 'en']).optional(),
  }),
});

// The museum's own long texts that belong to no festival, each with a page made for it (src/pages/plebiscito-1902.astro).
const historia = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/historia' }),
  schema: z.object({
    title: z.string().min(1),
    autor: z.string().min(1),
    fecha: z.coerce.date(),
    resumen: z.string().min(1).max(300),
  }),
});

export const collections = { articulos, festivales, historia };
