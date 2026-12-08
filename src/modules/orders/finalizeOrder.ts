import { prisma } from '@/lib/prisma';
import {
  FinancialStatus,
  PaymentMethodType,
  PaymentProvider,
  ReservationStatus,
} from '@prisma/client';

export async function finalizePaidOrder(params: {
  orderId: string;
  provider: PaymentProvider;
  providerPaymentId: string;
  methodType: PaymentMethodType;
  amountCents: number;
  currencyCode: string;
  idempotencyKey: string;
  cardBrand?: string | null;
  cardLast4?: string | null;
  cartId?: string | null;
  rawMetadata?: Record<string, unknown>;
}) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: params.orderId },
      include: { items: true },
    });
    if (!order) throw new Error('Order not found');

    // Idempotent guard: if already PAID, return safely
    if (order.financialStatus === FinancialStatus.PAID) {
      return order;
    }

    await tx.payment.upsert({
      where: { providerPaymentId: params.providerPaymentId },
      update: { status: 'SUCCEEDED' },
      create: {
        orderId: order.id,
        provider: params.provider,
        providerPaymentId: params.providerPaymentId,
        methodType: params.methodType,
        cardBrand: params.cardBrand ?? null,
        cardLast4: params.cardLast4 ?? null,
        amountCents: params.amountCents,
        currencyCode: params.currencyCode,
        status: 'SUCCEEDED',
        idempotencyKey: params.idempotencyKey,
        rawMetadata: (params.rawMetadata ?? {}) as object,
      },
    });

    const updatedOrder = await tx.order.update({
      where: { id: order.id },
      data: {
        financialStatus: FinancialStatus.PAID,
        fulfillmentStatus: 'PROCESSING',
      },
      include: { items: true },
    });

    // Deduct stock (supports strict inventory + dropship audit ledger)
    for (const item of order.items) {
      if (!item.variantId) continue;
      const unitsToDeduct = item.qty * item.unitsPerBundle;
      await tx.productVariant.update({
        where: { id: item.variantId },
        data: { stockQty: { decrement: unitsToDeduct } },
      });
      await tx.inventoryLedger.create({
        data: {
          variantId: item.variantId,
          deltaQty: -unitsToDeduct,
          reason: 'SALE',
          referenceId: order.orderNumber,
        },
      });
    }

    // Increment discount usage
    if (order.discountId) {
      await tx.discount.update({
        where: { id: order.discountId },
        data: { usageCount: { increment: 1 } },
      });
    }

    // Consume reservations and clear cart
    if (params.cartId) {
      await tx.stockReservation.updateMany({
        where: { cartId: params.cartId, status: ReservationStatus.ACTIVE },
        data: { status: ReservationStatus.CONSUMED },
      });
      await tx.cartItem.deleteMany({ where: { cartId: params.cartId } });
    }

    return updatedOrder;
  });
}
