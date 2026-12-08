import React from 'react';
import { prisma } from '@/lib/prisma';
import { CatalogClient } from '@/components/CatalogClient';

export const dynamic = 'force-dynamic';

export default async function CatalogPage() {
  const products = await prisma.product.findMany({
    where: { status: 'ACTIVE' },
    include: {
      media: { orderBy: { position: 'asc' }, take: 1 },
      variants: { where: { isActive: true }, orderBy: { position: 'asc' } },
      category: { select: { slug: true, name: true } },
    },
    orderBy: [{ position: 'asc' }, { createdAt: 'desc' }],
  });

  return <CatalogClient products={products} />;
}
