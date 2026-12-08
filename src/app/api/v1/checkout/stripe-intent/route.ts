import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentSession, getExistingCartToken } from '@/lib/auth';
import { calculateOrderTotals } from '@/modules/pricing/calculateOrderTotals';
import { getStripe, isStripeConfigured } from '@/modules/payment/stripe';
import { finalizePaidOrder } from '@/modules/orders/finalizeOrder';
import { PaymentMethodType, PaymentProvider } from '@prisma/client';
import { z } from 'zod';

const addressSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  address1: z.string().min(1),
  address2: z.string().optional(),
  city: z.string().min(1),
  state: z.string().min(1),
  zip: z.string().min(1),
  country: z.string().min(2).max(2).default('US'),
});

const payloadSchema = z.object({
  email: z.string().email(),
  phone: z.string().optional(),
  shippingAddress: addressSchema,
  billingAddress: addressSchema.optional(),
  discountCode: z.string().nullable().optional(),
  currencyCode: z.string().default('USD'),
  paymentMethodChoice: z.enum(['CARD', 'APPLE_PAY', 'GOOGLE_PAY', 'LINK', 'PAYPAL']).default('CARD'),
  demoConfirm: z.boolean().optional(),
});

function generateOrderNumber(): string {
  const rand = Math.floor(100000 + Math.random() * 900000);
  return `ESL-${rand}`;
}

export async function POST(req: NextRequest) {
  try {
    const body = payloadSchema.parse(await req.json());
    const token = await getExistingCartToken();
    const session = await getCurrentSession();

    if (!token) {
      return NextResponse.json({ error: 'Cart session expired' }, { status: 400 });
    }

    const cart = await prisma.cart.findUnique({
      where: { guestToken: token },
      include: { items: true },
    });

    if (!cart || cart.items.length === 0) {
      return NextResponse.json({ error: 'Your cart is empty' }, { status: 400 });
    }

    const pricing = await calculateOrderTotals({
      items: cart.items.map((i) => ({
        variantId: i.variantId,
        qty: i.qty,
        isOrderBump: i.isOrderBump,
      })),
      currencyCode: body.currencyCode || cart.currencyCode,
      discountCode: body.discountCode !== undefined ? body.discountCode : cart.discountCode,
      countryCode: body.shippingAddress.country,
      stateCode: body.shippingAddress.state,
    });

    if (pricing.stockIssues.length > 0) {
      return NextResponse.json(
        { error: 'Insufficient stock', details: pricing.stockIssues },
        { status: 409 }
      );
    }

    const orderNumber = generateOrderNumber();
    const order = await prisma.order.create({
      data: {
        orderNumber,
        userId: session?.userId ?? null,
        guestEmail: body.email.trim().toLowerCase(),
        phone: body.phone || null,
        shippingAddress: body.shippingAddress,
        billingAddress: body.billingAddress || body.shippingAddress,
        currencyCode: pricing.currencyCode,
        fxRateSnapshot: pricing.fxRate,
        subtotalUsdCents: pricing.subtotalUsdCents,
        discountUsdCents: pricing.discountUsdCents,
        shippingUsdCents: pricing.shippingUsdCents,
        taxUsdCents: pricing.taxUsdCents,
        totalUsdCents: pricing.totalUsdCents,
        totalDisplayCents: pricing.totalDisplayCents,
        discountId: pricing.discountId,
        discountCode: pricing.discountCode,
        financialStatus: 'PENDING',
        fulfillmentStatus: 'UNFULFILLED',
        items: {
          create: pricing.items.map((item) => ({
            productId: item.productId,
            variantId: item.variantId,
            skuSnapshot: item.sku,
            titleSnapshot: item.title,
            variantLabelSnapshot: item.variantLabel,
            imageSnapshot: item.image,
            qty: item.qty,
            unitsPerBundle: item.unitsPerBundle,
            unitPriceUsdCents: item.unitPriceUsdCents,
            compareAtUsdCents: item.compareAtUsdCents,
            costUsdCents: item.costUsdCents,
            isUpsell: item.isOrderBump,
          })),
        },
      },
    });

    const stripe = getStripe();
    if (stripe && isStripeConfigured() && !body.demoConfirm) {
      const paymentIntent = await stripe.paymentIntents.create(
        {
          amount: Math.max(50, pricing.totalDisplayCents),
          currency: pricing.currencyCode.toLowerCase(),
          automatic_payment_methods: { enabled: true },
          receipt_email: order.guestEmail,
          metadata: {
            orderId: order.id,
            orderNumber: order.orderNumber,
            cartId: cart.id,
          },
        },
        { idempotencyKey: `pi-${order.id}` }
      );

      return NextResponse.json({
        mode: 'stripe',
        orderId: order.id,
        orderNumber: order.orderNumber,
        clientSecret: paymentIntent.client_secret,
        pricing,
      });
    }

    // Local Sandbox / Demo Checkout when Stripe keys are not yet configured
    const methodMap: Record<string, PaymentMethodType> = {
      CARD: PaymentMethodType.CARD,
      APPLE_PAY: PaymentMethodType.APPLE_PAY,
      GOOGLE_PAY: PaymentMethodType.GOOGLE_PAY,
      LINK: PaymentMethodType.LINK,
      PAYPAL: PaymentMethodType.PAYPAL,
    };

    const paidOrder = await finalizePaidOrder({
      orderId: order.id,
      provider: PaymentProvider.DEMO,
      providerPaymentId: `demo_${order.orderNumber}_${Date.now()}`,
      methodType: methodMap[body.paymentMethodChoice] || PaymentMethodType.CARD,
      amountCents: pricing.totalDisplayCents,
      currencyCode: pricing.currencyCode,
      idempotencyKey: `demo-idemp-${order.id}`,
      cardBrand: body.paymentMethodChoice === 'CARD' ? 'visa' : body.paymentMethodChoice.toLowerCase(),
      cardLast4: '4242',
      cartId: cart.id,
      rawMetadata: { mode: 'sandbox_demo', note: 'Configure STRIPE_SECRET_KEY for live Stripe Element' },
    });

    return NextResponse.json({
      mode: 'demo',
      orderId: paidOrder.id,
      orderNumber: paidOrder.orderNumber,
      totalDisplayCents: paidOrder.totalDisplayCents,
      currencyCode: paidOrder.currencyCode,
      email: paidOrder.guestEmail,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to initiate payment' },
      { status: 400 }
    );
  }
}
