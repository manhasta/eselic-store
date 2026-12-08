import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';
import { getStripe } from '@/modules/payment/stripe';
import { refundPayPalCapture } from '@/modules/payment/paypal';
import { FinancialStatus, PaymentProvider } from '@prisma/client';
import { z } from 'zod';

const refundSchema = z.object({
  amountUsdCents: z.number().int().positive(),
  reason: z.string().max(300).optional(),
  restockItems: z.boolean().default(false),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  try {
    const { id } = await context.params;
    const body = refundSchema.parse(await req.json());

    const order = await prisma.order.findUnique({
      where: { id },
      include: { payments: true, items: true, refunds: true },
    });
    if (!order) return NextResponse.json({ error: 'Order not found' }, { status: 404 });

    const payment = order.payments.find((p) => p.status === 'SUCCEEDED');
    let providerRefundId = `ref_manual_${Date.now()}`;

    if (payment?.provider === PaymentProvider.STRIPE) {
      const stripe = getStripe();
      if (stripe) {
        const res = await stripe.refunds.create({
          payment_intent: payment.providerPaymentId,
          amount: Math.round(body.amountUsdCents * order.fxRateSnapshot),
        });
        providerRefundId = res.id;
      }
    } else if (payment?.provider === PaymentProvider.PAYPAL) {
      const res = await refundPayPalCapture(
        payment.providerPaymentId,
        Math.round(body.amountUsdCents * order.fxRateSnapshot),
        order.currencyCode
      );
      providerRefundId = res?.id || providerRefundId;
    }

    const totalPreviouslyRefunded = order.refunds.reduce((s, r) => s + r.amountUsdCents, 0);
    const isFullRefund = totalPreviouslyRefunded + body.amountUsdCents >= order.totalUsdCents;

    const refund = await prisma.$transaction(async (tx) => {
      const created = await tx.refund.create({
        data: {
          orderId: order.id,
          paymentId: payment?.id ?? null,
          providerRefundId,
          amountUsdCents: body.amountUsdCents,
          reason: body.reason || 'Customer request',
          restockItems: body.restockItems,
        },
      });

      await tx.order.update({
        where: { id: order.id },
        data: {
          financialStatus: isFullRefund
            ? FinancialStatus.REFUNDED
            : FinancialStatus.PARTIALLY_REFUNDED,
        },
      });

      if (body.restockItems) {
        for (const item of order.items) {
          if (!item.variantId) continue;
          const units = item.qty * item.unitsPerBundle;
          await tx.productVariant.update({
            where: { id: item.variantId },
            data: { stockQty: { increment: units } },
          });
          await tx.inventoryLedger.create({
            data: {
              variantId: item.variantId,
              deltaQty: units,
              reason: 'RETURN_RESTOCK',
              referenceId: order.orderNumber,
            },
          });
        }
      }

      return created;
    });

    return NextResponse.json({ refund, isFullRefund });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Refund failed' },
      { status: 400 }
    );
  }
}
