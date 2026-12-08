import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q')?.trim();
  const bestSellers = searchParams.get('bestSellers') === 'true';
  const category = searchParams.get('category')?.trim();
  const limit = Math.min(50, Math.max(1, Number(searchParams.get('limit') || 30)));

  const products = await prisma.product.findMany({
    where: {
      status: 'ACTIVE',
      ...(bestSellers ? { isBestSeller: true } : {}),
      ...(category ? { category: { slug: category } } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: 'insensitive' } },
              { tagline: { contains: q, mode: 'insensitive' } },
              { slug: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    include: {
      media: { orderBy: { position: 'asc' } },
      variants: { where: { isActive: true }, orderBy: { position: 'asc' } },
      category: true,
    },
    orderBy: [{ position: 'asc' }, { createdAt: 'desc' }],
    take: limit,
  });

  return NextResponse.json({ products });
}
