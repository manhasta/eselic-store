import { z } from 'zod';

export const variantInputSchema = z.object({
  id: z.string().optional(),
  sku: z.string().min(1),
  label: z.string().min(1),
  unitsPerBundle: z.number().int().min(1).max(100).default(1),
  priceUsdCents: z.number().int().min(0),
  compareAtUsdCents: z.number().int().min(0).default(0),
  costUsdCents: z.number().int().min(0).default(0),
  weightGrams: z.number().int().min(0).default(65),
  stockQty: z.number().int().min(0).default(100),
  inventoryPolicy: z.enum(['DENY', 'CONTINUE_DROPSHIP']).default('CONTINUE_DROPSHIP'),
  supplierSku: z.string().nullable().optional(),
  position: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

export const mediaInputSchema = z.object({
  url: z.string().min(1),
  altText: z.string().nullable().optional(),
  position: z.number().int().min(0).default(0),
});

export const productPayloadSchema = z.object({
  title: z.string().min(2),
  slug: z.string().min(2),
  tagline: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']).default('ACTIVE'),
  isBestSeller: z.boolean().default(false),
  categoryId: z.string().nullable().optional(),
  position: z.number().int().min(0).default(0),
  seoTitle: z.string().nullable().optional(),
  seoDesc: z.string().nullable().optional(),
  highlights: z.array(z.string()).default([]),
  specs: z.array(z.object({ label: z.string(), value: z.string() })).default([]),
  storyBlocks: z
    .array(z.object({ title: z.string(), text: z.string(), img: z.string() }))
    .default([]),
  comparisonRows: z
    .array(z.object({ feature: z.string(), eselic: z.boolean(), others: z.boolean() }))
    .default([]),
  faqs: z.array(z.object({ q: z.string(), a: z.string() })).default([]),
  media: z.array(mediaInputSchema).default([]),
  variants: z.array(variantInputSchema).min(1, 'At least one variant is required'),
});
