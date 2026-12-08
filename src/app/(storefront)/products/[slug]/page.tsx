import React from 'react';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { ProductDetailClient } from '@/components/ProductDetailClient';

export const dynamic = 'force-dynamic';

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const product = await prisma.product.findUnique({
    where: { slug },
    include: {
      media: { orderBy: { position: 'asc' } },
      variants: { where: { isActive: true }, orderBy: { position: 'asc' } },
      reviews: { where: { status: 'APPROVED' }, orderBy: { createdAt: 'desc' } },
    },
  });

  if (!product || product.status !== 'ACTIVE') {
    notFound();
  }

  const firstVar = product.variants[0];
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    image: product.media.map((m) => m.url),
    description: product.tagline || product.title,
    sku: firstVar?.sku,
    offers: firstVar
      ? {
          '@type': 'Offer',
          priceCurrency: 'USD',
          price: (firstVar.priceUsdCents / 100).toFixed(2),
          availability: 'https://schema.org/InStock',
        }
      : undefined,
    aggregateRating:
      product.reviewCount > 0
        ? {
            '@type': 'AggregateRating',
            ratingValue: product.ratingAvg,
            reviewCount: product.reviews.length || product.reviewCount,
          }
        : undefined,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ProductDetailClient
        product={{
          ...product,
          highlights: (product.highlights as string[]) || [],
          specs: (product.specs as Array<{ label: string; value: string }>) || [],
          storyBlocks:
            (product.storyBlocks as Array<{ title: string; text: string; img: string }>) || [],
          comparisonRows:
            (product.comparisonRows as Array<{ feature: string; eselic: boolean; others: boolean }>) ||
            [],
          faqs: (product.faqs as Array<{ q: string; a: string }>) || [],
        }}
      />
    </>
  );
}
