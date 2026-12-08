import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { FulfillmentStatus, ShipmentStatus } from '@prisma/client';
import { z } from 'zod';

const trackingWebhookSchema = z.object({
  trackingNumber: z.string().min(3),
  status: z.enum(['LABEL_CREATED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'EXCEPTION']),
  location: z.string().optional(),
  description: z.string().min(1),
  occurredAt: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const secret = process.env.TRACKING_WEBHOOK_SECRET;
  const headerSecret = req.headers.get('x-tracking-secret');
  if (secret && secret !== 'replace_me' && headerSecret !== secret) {
    return NextResponse.json({ error: 'Unauthorized webhook' }, { status: 401 });
  }

  try {
    const body = trackingWebhookSchema.parse(await req.json());
    const shipment = await prisma.shipment.findFirst({
      where: { trackingNumber: body.trackingNumber },
    });
    if (!shipment) {
      return NextResponse.json({ error: 'Shipment not found' }, { status: 404 });
    }

    await prisma.shipment.update({
      where: { id: shipment.id },
      data: {
        status: body.status as ShipmentStatus,
        ...(body.status === 'DELIVERED' ? { deliveredAt: new Date() } : {}),
        events: {
          create: {
            status: body.status,
            location: body.location ?? null,
            description: body.description,
            occurredAt: body.occurredAt ? new Date(body.occurredAt) : new Date(),
          },
        },
      },
    });

    if (body.status === 'DELIVERED') {
      await prisma.order.update({
        where: { id: shipment.orderId },
        data: { fulfillmentStatus: FulfillmentStatus.DELIVERED },
      });
    }

    return NextResponse.json({ updated: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Invalid tracking payload' },
      { status: 400 }
    );
  }
}
