import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentSession, getExistingCartToken } from '@/lib/auth';
import { calculateOrderTotals } from '@/modules/pricing/calculateOrderTotals';
import { createPayPalOrder, isPayPalConfigured } from '@/modules/payment/paypal';
import { z } from 'zod';

const schema = z.object({
  email: z.string().email(),
  phone: z.string().optional(),
  shippingAddress: z.object({
    firstName: z.string().min(1),
    lastName: z.string().min(1),
    address1: z.string().min(1),
    address2: z.string().optional(),
    city: z.string().min(1),
    state: z.string().min(1),
    zip: z.string().min(1),
    country: z.string().default('US'),
  }),
  discountCode: z.string().nullable().optional(),
  currencyCode: z.string().default('USD'),
});

export async function POST(req: NextRequest) {
  if (!isPayPalConfigured()) {
    return NextResponse.json(
      { error: 'PayPal is not configured yet. Add NEXT_PUBLIC_PAYPAL_CLIENT_ID & PAYPAL_CLIENT_SECRET.' },
      { status: 503 }
    );
  }

  try {
    const body = schema.parse(await req.json());
    const token = await getExistingCartToken();
    const session = await getCurrentSession();
    if (!token) return NextResponse.json({ error: 'Cart is empty' }, { status: 400 });

    const cart = await prisma.cart.findUnique({
      where: { guestToken: token },
      include: { items: true },
    });
    if (!cart || cart.items.length === 0) {
      return NextResponse.json({ error: 'Cart is empty' }, { status: 400 });
    }

    const pricing = await calculateOrderTotals({
      items: cart.items.map((i) => ({ variantId: i.variantId, qty: i.qty, isOrderBump: i.isOrderBump })),
      currencyCode: body.currencyCode,
      discountCode: body.discountCode ?? cart.discountCode,
      countryCode: body.shippingAddress.country,
      stateCode: body.shippingAddress.state,
    });

    if (pricing.stockIssues.length > 0) {
      return NextResponse.json({ error: 'Insufficient stock', details: pricing.stockIssues }, { status: 409 });
    }

    const orderNumber = `ESL-${Math.floor(100000 + Math.random() * 900000)}`;
    const order = await prisma.order.create({
      data: {
        orderNumber,
        userId: session?.userId ?? null,
        guestEmail: body.email.trim().toLowerCase(),
        phone: body.phone || null,
        shippingAddress: body.shippingAddress,
        billingAddress: body.shippingAddress,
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

    const ppOrder = await createPayPalOrder({
      orderNumber: order.orderNumber,
      amountCents: pricing.totalDisplayCents,
      currencyCode: pricing.currencyCode,
    });

    return NextResponse.json({
      orderId: order.id,
      orderNumber: order.orderNumber,
      paypalOrderId: ppOrder.id,
      cartId: cart.id,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'PayPal create order error' },
      { status: 400 }
    );
  }
}
