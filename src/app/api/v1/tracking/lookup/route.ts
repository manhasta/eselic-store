import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { checkRateLimit } from '@/lib/redis';
import { z } from 'zod';

const schema = z.object({
  email: z.string().email(),
  orderNumber: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for') || 'local';
  if (!(await checkRateLimit(`tracking:${ip}`, 15, 60))) {
    return NextResponse.json({ error: 'Too many requests. Please wait a minute.' }, { status: 429 });
  }

  try {
    const body = schema.parse(await req.json());
    const normalizedEmail = body.email.trim().toLowerCase();
    const cleanedOrder = body.orderNumber?.replace(/^#/, '').trim().toUpperCase();

    const order = await prisma.order.findFirst({
      where: {
        guestEmail: normalizedEmail,
        ...(cleanedOrder ? { orderNumber: cleanedOrder } : {}),
      },
      include: {
        items: true,
        shipments: {
          include: { events: { orderBy: { occurredAt: 'desc' } } },
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!order) {
      return NextResponse.json(
        { error: 'No matching order found for this email and order number.' },
        { status: 404 }
      );
    }

    const shipAddr = (order.shippingAddress || {}) as Record<string, string>;

    // Mask street address & phone PII on public lookup
    return NextResponse.json({
      order: {
        orderNumber: order.orderNumber,
        createdAt: order.createdAt,
        financialStatus: order.financialStatus,
        fulfillmentStatus: order.fulfillmentStatus,
        destination: [shipAddr.city, shipAddr.state, shipAddr.country].filter(Boolean).join(', '),
        currencyCode: order.currencyCode,
        totalDisplayCents: order.totalDisplayCents,
        items: order.items.map((i) => ({
          title: i.titleSnapshot,
          variant: i.variantLabelSnapshot,
          qty: i.qty,
          image: i.imageSnapshot,
        })),
        shipments: order.shipments.map((s) => ({
          carrierCode: s.carrierCode,
          trackingNumber: s.trackingNumber,
          trackingUrl: s.trackingUrl,
          status: s.status,
          estimatedDeliveryAt: s.estimatedDeliveryAt,
          events: s.events,
        })),
      },
    });
  } catch {
    return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
  }
}
