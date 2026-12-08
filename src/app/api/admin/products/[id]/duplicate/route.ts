import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { id } = await context.params;
  const source = await prisma.product.findUnique({
    where: { id },
    include: {
      media: { orderBy: { position: 'asc' } },
      variants: { orderBy: { position: 'asc' } },
    },
  });
  if (!source) return NextResponse.json({ error: 'Product not found' }, { status: 404 });

  const suffix = Math.floor(1000 + Math.random() * 9000);
  const cloned = await prisma.product.create({
    data: {
      slug: `${source.slug}-copy-${suffix}`,
      title: `${source.title} (Copy)`,
      tagline: source.tagline,
      description: source.description,
      status: 'DRAFT',
      isBestSeller: false,
      categoryId: source.categoryId,
      highlights: source.highlights ?? [],
      specs: source.specs ?? [],
      storyBlocks: source.storyBlocks ?? [],
      comparisonRows: source.comparisonRows ?? [],
      faqs: source.faqs ?? [],
      seoTitle: source.seoTitle,
      seoDesc: source.seoDesc,
      media: {
        create: source.media.map((m) => ({
          url: m.url,
          altText: m.altText,
          position: m.position,
        })),
      },
      variants: {
        create: source.variants.map((v) => ({
          sku: `${v.sku}-CP${suffix}`,
          label: v.label,
          unitsPerBundle: v.unitsPerBundle,
          priceUsdCents: v.priceUsdCents,
          compareAtUsdCents: v.compareAtUsdCents,
          costUsdCents: v.costUsdCents,
          weightGrams: v.weightGrams,
          stockQty: v.stockQty,
          inventoryPolicy: v.inventoryPolicy,
          supplierSku: v.supplierSku,
          position: v.position,
          isActive: v.isActive,
        })),
      },
    },
    include: {
      media: { orderBy: { position: 'asc' } },
      variants: { orderBy: { position: 'asc' } },
      category: true,
    },
  });

  return NextResponse.json({ product: cloned }, { status: 201 });
}
