import { NextRequest, NextResponse } from 'next/server';
import { getStripe } from '@/modules/payment/stripe';
import { finalizePaidOrder } from '@/modules/orders/finalizeOrder';
import { prisma } from '@/lib/prisma';
import { FinancialStatus, PaymentMethodType, PaymentProvider } from '@prisma/client';
import Stripe from 'stripe';

export async function POST(req: NextRequest) {
  const stripe = getStripe();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !webhookSecret) {
    return NextResponse.json({ error: 'Stripe webhook not configured' }, { status: 503 });
  }

  const rawBody = await req.text();
  const signature = req.headers.get('stripe-signature');
  if (!signature) {
    return NextResponse.json({ error: 'Missing signature' }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (err) {
    return NextResponse.json(
      { error: `Invalid Stripe signature: ${err instanceof Error ? err.message : 'unknown'}` },
      { status: 400 }
    );
  }

  if (event.type === 'payment_intent.succeeded') {
    const pi = event.data.object as Stripe.PaymentIntent;
    const orderId = pi.metadata?.orderId;
    const cartId = pi.metadata?.cartId;

    if (orderId) {
      await finalizePaidOrder({
        orderId,
        provider: PaymentProvider.STRIPE,
        providerPaymentId: pi.id,
        methodType: PaymentMethodType.CARD,
        amountCents: pi.amount_received,
        currencyCode: pi.currency.toUpperCase(),
        idempotencyKey: `stripe-evt-${event.id}`,
        cartId,
        rawMetadata: { eventId: event.id, paymentMethod: pi.payment_method },
      });
    }
  } else if (event.type === 'charge.refunded') {
    const charge = event.data.object as Stripe.Charge;
    const piId = typeof charge.payment_intent === 'string' ? charge.payment_intent : null;
    if (piId) {
      const payment = await prisma.payment.findUnique({ where: { providerPaymentId: piId } });
      if (payment) {
        const isFull = charge.amount_refunded >= charge.amount;
        await prisma.order.update({
          where: { id: payment.orderId },
          data: {
            financialStatus: isFull
              ? FinancialStatus.REFUNDED
              : FinancialStatus.PARTIALLY_REFUNDED,
          },
        });
      }
    }
  }

  return NextResponse.json({ received: true });
}
