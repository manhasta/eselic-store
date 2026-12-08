import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { capturePayPalOrder } from '@/modules/payment/paypal';
import { finalizePaidOrder } from '@/modules/orders/finalizeOrder';
import { PaymentMethodType, PaymentProvider } from '@prisma/client';
import { z } from 'zod';

const schema = z.object({
  orderId: z.string().min(1),
  paypalOrderId: z.string().min(1),
  cartId: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = schema.parse(await req.json());
    const order = await prisma.order.findUnique({ where: { id: body.orderId } });
    if (!order) return NextResponse.json({ error: 'Order not found' }, { status: 404 });

    const capture = await capturePayPalOrder(body.paypalOrderId);
    const captureId =
      capture?.purchase_units?.[0]?.payments?.captures?.[0]?.id || body.paypalOrderId;

    const paid = await finalizePaidOrder({
      orderId: order.id,
      provider: PaymentProvider.PAYPAL,
      providerPaymentId: captureId,
      methodType: PaymentMethodType.PAYPAL,
      amountCents: order.totalDisplayCents,
      currencyCode: order.currencyCode,
      idempotencyKey: `paypal-cap-${captureId}`,
      cartId: body.cartId,
      rawMetadata: capture,
    });

    return NextResponse.json({
      success: true,
      orderNumber: paid.orderNumber,
      financialStatus: paid.financialStatus,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'PayPal capture failed' },
      { status: 400 }
    );
  }
}
