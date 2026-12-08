import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';
import { InventoryPolicy, ProductStatus } from '@prisma/client';
import { productPayloadSchema } from '@/modules/catalog/productSchema';

export async function GET(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q')?.trim();
  const status = searchParams.get('status')?.trim();

  const products = await prisma.product.findMany({
    where: {
      ...(status && ['DRAFT', 'ACTIVE', 'ARCHIVED'].includes(status)
        ? { status: status as ProductStatus }
        : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: 'insensitive' } },
              { slug: { contains: q, mode: 'insensitive' } },
              { variants: { some: { sku: { contains: q, mode: 'insensitive' } } } },
            ],
          }
        : {}),
    },
    include: {
      media: { orderBy: { position: 'asc' } },
      variants: { orderBy: { position: 'asc' } },
      category: true,
      _count: { select: { reviews: true, orderItems: true } },
    },
    orderBy: [{ position: 'asc' }, { createdAt: 'desc' }],
  });

  return NextResponse.json({ products });
}

export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  try {
    const body = productPayloadSchema.parse(await req.json());
    const cleanSlug = body.slug
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/(^-|-$)/g, '');

    const existingSlug = await prisma.product.findUnique({ where: { slug: cleanSlug } });
    if (existingSlug) {
      return NextResponse.json(
        { error: `Slug "${cleanSlug}" already exists. Please choose another.` },
        { status: 409 }
      );
    }

    const product = await prisma.product.create({
      data: {
        slug: cleanSlug,
        title: body.title.trim(),
        tagline: body.tagline?.trim() || null,
        description: body.description?.trim() || null,
        status: body.status as ProductStatus,
        isBestSeller: body.isBestSeller,
        categoryId: body.categoryId || null,
        position: body.position,
        seoTitle: body.seoTitle?.trim() || null,
        seoDesc: body.seoDesc?.trim() || null,
        highlights: body.highlights.filter((h) => h.trim().length > 0),
        specs: body.specs.filter((s) => s.label.trim() || s.value.trim()),
        storyBlocks: body.storyBlocks.filter((b) => b.title.trim() || b.text.trim()),
        comparisonRows: body.comparisonRows.filter((r) => r.feature.trim()),
        faqs: body.faqs.filter((f) => f.q.trim() || f.a.trim()),
        media: {
          create: body.media
            .filter((m) => m.url.trim().length > 0)
            .map((m, idx) => ({
              url: m.url.trim(),
              altText: m.altText?.trim() || body.title.trim(),
              position: idx,
            })),
        },
        variants: {
          create: body.variants.map((v, idx) => ({
            sku: v.sku.trim().toUpperCase(),
            label: v.label.trim(),
            unitsPerBundle: v.unitsPerBundle,
            priceUsdCents: v.priceUsdCents,
            compareAtUsdCents: v.compareAtUsdCents,
            costUsdCents: v.costUsdCents,
            weightGrams: v.weightGrams,
            stockQty: v.stockQty,
            inventoryPolicy: v.inventoryPolicy as InventoryPolicy,
            supplierSku: v.supplierSku?.trim() || null,
            position: idx,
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

    return NextResponse.json({ product }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to create product' },
      { status: 400 }
    );
  }
}
