import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { finalizePaidOrder } from '@/modules/orders/finalizeOrder';
import { FinancialStatus, PaymentMethodType, PaymentProvider } from '@prisma/client';

export async function POST(req: NextRequest) {
  try {
    const event = await req.json();
    const eventType = event?.event_type as string | undefined;

    if (eventType === 'PAYMENT.CAPTURE.COMPLETED') {
      const resource = event.resource;
      const orderNumber = resource?.custom_id as string | undefined;
      if (orderNumber) {
        const order = await prisma.order.findUnique({ where: { orderNumber } });
        if (order) {
          await finalizePaidOrder({
            orderId: order.id,
            provider: PaymentProvider.PAYPAL,
            providerPaymentId: resource.id,
            methodType: PaymentMethodType.PAYPAL,
            amountCents: order.totalDisplayCents,
            currencyCode: order.currencyCode,
            idempotencyKey: `pp-evt-${event.id}`,
            rawMetadata: resource,
          });
        }
      }
    } else if (eventType === 'PAYMENT.CAPTURE.REFUNDED') {
      const orderNumber = event?.resource?.custom_id as string | undefined;
      if (orderNumber) {
        await prisma.order.updateMany({
          where: { orderNumber },
          data: { financialStatus: FinancialStatus.REFUNDED },
        });
      }
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'PayPal webhook error' },
      { status: 400 }
    );
  }
}
