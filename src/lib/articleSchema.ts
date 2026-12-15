import { z } from 'astro/zod';

export const authorSchema = z.object({
  name: z.string().min(1),
  role: z.string().min(1),
  avatar: z.string().min(1),
  url: z.string().min(1).optional(),
  sameAs: z.array(z.string().min(1)).optional(),
});

export const articleSeoSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  ogImage: z.string().min(1),
});

export const headingBlockSchema = z.object({
  type: z.literal('heading'),
  level: z.union([z.literal(2), z.literal(3)]),
  text: z.string().min(1),
  anchor: z.string().min(1),
});

export const paragraphBlockSchema = z.object({
  type: z.literal('paragraph'),
  html: z.string().min(1),
});

export const listBlockSchema = z.object({
  type: z.literal('list'),
  ordered: z.boolean(),
  items: z.array(z.string().min(1)).min(1),
});

export const quoteBlockSchema = z.object({
  type: z.literal('quote'),
  html: z.string().min(1),
});

export const calloutBlockSchema = z.object({
  type: z.literal('callout'),
  title: z.string().min(1),
  html: z.string().min(1),
});

export const kpiItemSchema = z.object({
  value: z.string().min(1),
  label: z.string().min(1),
  sub: z.string().min(1),
});

export const kpisBlockSchema = z.object({
  type: z.literal('kpis'),
  items: z.array(kpiItemSchema).min(1),
});

export const tableBadgeSchema = z.object({
  column: z.number().int().nonnegative(),
  label: z.string().min(1),
  tone: z.enum(['accent', 'blue']).default('blue'),
});

export const tableBlockSchema = z.object({
  type: z.literal('table'),
  headers: z.array(z.string().min(1)).min(1),
  rows: z.array(z.array(z.string())),
  badges: z.array(tableBadgeSchema).optional(),
});

export const figureBlockSchema = z.object({
  type: z.literal('figure'),
  src: z.string().min(1),
  alt: z.string().min(1),
  caption: z.string(),
  zoomable: z.boolean().default(true),
});

export const KNOWN_BLOCK_TYPES = new Set([
  'heading',
  'paragraph',
  'list',
  'quote',
  'callout',
  'kpis',
  'table',
  'figure',
]);

export const knownBlockSchema = z.discriminatedUnion('type', [
  headingBlockSchema,
  paragraphBlockSchema,
  listBlockSchema,
  quoteBlockSchema,
  calloutBlockSchema,
  kpisBlockSchema,
  tableBlockSchema,
  figureBlockSchema,
]);

export const unknownBlockSchema = z
  .object({
    type: z.string().min(1),
  })
  .passthrough();

export const articleBlockSchema = z.union([
  knownBlockSchema,
  unknownBlockSchema.refine((val) => !KNOWN_BLOCK_TYPES.has(val.type), {
    message: 'Invalid fields for known article block type',
  }),
]);

export const articleSchema = z.object({
  slug: z.string().min(1),
  status: z.enum(['draft', 'published']),
  title: z.string().min(1),
  subtitle: z.string().min(1),
  kicker: z.string().min(1),
  author: authorSchema,
  publishedAt: z.string().min(1),
  updatedAt: z.string().min(1),
  readTimeMin: z.number().int().positive(),
  cover: z.string().min(1).optional(),
  excerpt: z.string().min(1).max(160).optional(),
  tags: z.array(z.string().min(1)).default([]),
  focusAreas: z.string().optional(),
  targetAudience: z.string().optional(),
  seo: articleSeoSchema,
  blocks: z.array(articleBlockSchema),
});

export type Author = z.infer<typeof authorSchema>;
export type ArticleSeo = z.infer<typeof articleSeoSchema>;
export type HeadingBlock = z.infer<typeof headingBlockSchema>;
export type ParagraphBlock = z.infer<typeof paragraphBlockSchema>;
export type ListBlock = z.infer<typeof listBlockSchema>;
export type QuoteBlock = z.infer<typeof quoteBlockSchema>;
export type CalloutBlock = z.infer<typeof calloutBlockSchema>;
export type KpiItem = z.infer<typeof kpiItemSchema>;
export type KpisBlock = z.infer<typeof kpisBlockSchema>;
export type TableBadge = z.infer<typeof tableBadgeSchema>;
export type TableBlock = z.infer<typeof tableBlockSchema>;
export type FigureBlock = z.infer<typeof figureBlockSchema>;
export type KnownArticleBlock = z.infer<typeof knownBlockSchema>;
export type ArticleBlock = z.infer<typeof articleBlockSchema>;
export type Article = z.infer<typeof articleSchema>;
