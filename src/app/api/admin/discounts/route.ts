import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';
import { DiscountType } from '@prisma/client';
import { z } from 'zod';

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const discounts = await prisma.discount.findMany({ orderBy: { createdAt: 'desc' } });
  return NextResponse.json({ discounts });
}

const createSchema = z.object({
  code: z.string().min(2).max(24),
  description: z.string().optional(),
  type: z.enum(['PERCENT', 'FIXED_USD', 'FREE_SHIPPING']),
  value: z.number().int().min(0),
  minSubtotalCents: z.number().int().min(0).default(0),
});

export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  try {
    const body = createSchema.parse(await req.json());
    const discount = await prisma.discount.create({
      data: {
        code: body.code.trim().toUpperCase(),
        description: body.description || null,
        type: body.type as DiscountType,
        value: body.value,
        minSubtotalCents: body.minSubtotalCents,
      },
    });
    return NextResponse.json({ discount }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to create discount' },
      { status: 400 }
    );
  }
}
