import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';
import { FulfillmentStatus, ShipmentStatus } from '@prisma/client';
import { z } from 'zod';

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const orders = await prisma.order.findMany({
    include: {
      items: true,
      payments: true,
      refunds: true,
      shipments: { include: { events: { orderBy: { occurredAt: 'desc' } } } },
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });

  return NextResponse.json({ orders });
}

const fulfillSchema = z.object({
  orderId: z.string().min(1),
  carrierCode: z.string().min(2).default('USPS'),
  trackingNumber: z.string().min(4),
  supplierName: z.string().optional(),
  supplierOrderRef: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  try {
    const body = fulfillSchema.parse(await req.json());
    const shipment = await prisma.shipment.create({
      data: {
        orderId: body.orderId,
        carrierCode: body.carrierCode.toUpperCase(),
        trackingNumber: body.trackingNumber.trim(),
        supplierName: body.supplierName || 'Fulfillment Hub',
        supplierOrderRef: body.supplierOrderRef || null,
        trackingUrl: `https://t.17track.net/en#nums=${encodeURIComponent(body.trackingNumber.trim())}`,
        status: ShipmentStatus.IN_TRANSIT,
        estimatedDeliveryAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        events: {
          create: {
            status: 'IN_TRANSIT',
            location: 'Fulfillment Hub',
            description: `Dispatched via ${body.carrierCode.toUpperCase()} (${body.trackingNumber.trim()}).`,
            occurredAt: new Date(),
          },
        },
      },
    });

    await prisma.order.update({
      where: { id: body.orderId },
      data: { fulfillmentStatus: FulfillmentStatus.SHIPPED },
    });

    return NextResponse.json({ shipment }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to add shipment' },
      { status: 400 }
    );
  }
}
