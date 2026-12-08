import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';
import { InventoryPolicy, ProductStatus } from '@prisma/client';
import { productPayloadSchema } from '@/modules/catalog/productSchema';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { id } = await context.params;
  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      media: { orderBy: { position: 'asc' } },
      variants: { orderBy: { position: 'asc' } },
      category: true,
    },
  });

  if (!product) return NextResponse.json({ error: 'Product not found' }, { status: 404 });
  return NextResponse.json({ product });
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  try {
    const { id } = await context.params;
    const body = productPayloadSchema.parse(await req.json());
    const cleanSlug = body.slug
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/(^-|-$)/g, '');

    const existing = await prisma.product.findUnique({
      where: { id },
      include: { variants: true },
    });
    if (!existing) return NextResponse.json({ error: 'Product not found' }, { status: 404 });

    if (cleanSlug !== existing.slug) {
      const slugConflict = await prisma.product.findUnique({ where: { slug: cleanSlug } });
      if (slugConflict) {
        return NextResponse.json(
          { error: `Slug "${cleanSlug}" is already used by another product.` },
          { status: 409 }
        );
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.product.update({
        where: { id },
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
        },
      });

      // Replace media order cleanly
      await tx.productMedia.deleteMany({ where: { productId: id } });
      const validMedia = body.media.filter((m) => m.url.trim().length > 0);
      if (validMedia.length > 0) {
        await tx.productMedia.createMany({
          data: validMedia.map((m, idx) => ({
            productId: id,
            url: m.url.trim(),
            altText: m.altText?.trim() || body.title.trim(),
            position: idx,
          })),
        });
      }

      // Sync variants (update existing, create new, remove deleted)
      const incomingIds = new Set(body.variants.map((v) => v.id).filter(Boolean) as string[]);
      const toDelete = existing.variants
        .filter((v) => !incomingIds.has(v.id))
        .map((v) => v.id);

      if (toDelete.length > 0) {
        await tx.productVariant.deleteMany({ where: { id: { in: toDelete } } });
      }

      for (let idx = 0; idx < body.variants.length; idx++) {
        const v = body.variants[idx];
        const variantData = {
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
        };

        if (v.id && existing.variants.some((ev) => ev.id === v.id)) {
          await tx.productVariant.update({
            where: { id: v.id },
            data: variantData,
          });
        } else {
          await tx.productVariant.create({
            data: {
              productId: id,
              ...variantData,
            },
          });
        }
      }

      return tx.product.findUnique({
        where: { id },
        include: {
          media: { orderBy: { position: 'asc' } },
          variants: { orderBy: { position: 'asc' } },
          category: true,
        },
      });
    });

    return NextResponse.json({ product: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to update product' },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { id } = await context.params;
  await prisma.product.delete({ where: { id } });
  return NextResponse.json({ deleted: true });
}
