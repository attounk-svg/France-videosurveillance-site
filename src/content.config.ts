import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/** Articles « Conseils » (blog) : un fichier Markdown par article dans src/content/conseils/. */
const conseils = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/conseils' }),
  schema: z.object({
    title: z.string(),
    /** Meta description (≈ 150 caractères). */
    description: z.string(),
    /** Chapeau affiché sous le titre. */
    chapo: z.string(),
    date: z.coerce.date(),
    /** Visuel d'en-tête : nom d'une image de src/assets/categories/ (cameras, alarmes, enregistreurs…). */
    visuel: z.string().default('cameras'),
    rubrique: z.string().default('Vidéosurveillance'),
    /** Produits mis en avant : le moins cher du catalogue qui correspond aux filtres (facetsOf). */
    selection: z.array(z.object({
      libelle: z.string(),
      categorie: z.string(),
      filtres: z.record(z.string(), z.union([z.string(), z.number()])).default({}),
    })).default([]),
    /** Questions fréquentes en fin d'article (balisage FAQPage). */
    faq: z.array(z.object({ q: z.string(), r: z.string() })).default([]),
    brouillon: z.boolean().default(false),
  }),
});

export const collections = { conseils };
