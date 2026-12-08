import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { checkRateLimit } from '@/lib/redis';
import { z } from 'zod';

const schema = z.object({
  code: z.string().min(1).max(32),
  subtotalUsdCents: z.number().int().min(0).default(0),
});

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for') || 'local';
  const allowed = await checkRateLimit(`discount:${ip}`, 20, 60);
  if (!allowed) {
    return NextResponse.json({ error: 'Too many attempts. Please wait a minute.' }, { status: 429 });
  }

  try {
    const { code, subtotalUsdCents } = schema.parse(await req.json());
    const normalized = code.trim().toUpperCase();
    const discount = await prisma.discount.findUnique({ where: { code: normalized } });

    const now = new Date();
    if (
      !discount ||
      !discount.isActive ||
      (discount.startsAt && discount.startsAt > now) ||
      (discount.endsAt && discount.endsAt < now) ||
      (discount.usageLimit !== null && discount.usageCount >= discount.usageLimit)
    ) {
      return NextResponse.json(
        { valid: false, message: `Code "${normalized}" is invalid or expired.` },
        { status: 404 }
      );
    }

    if (subtotalUsdCents < discount.minSubtotalCents) {
      return NextResponse.json(
        {
          valid: false,
          message: `Minimum order of $${(discount.minSubtotalCents / 100).toFixed(2)} required for ${normalized}.`,
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      valid: true,
      code: discount.code,
      type: discount.type,
      value: discount.value,
      description: discount.description || `${discount.code} applied`,
    });
  } catch {
    return NextResponse.json({ valid: false, message: 'Invalid request' }, { status: 400 });
  }
}
