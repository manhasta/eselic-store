import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getExistingCartToken } from '@/lib/auth';
import { setReservationTTL } from '@/lib/redis';
import { calculateOrderTotals } from '@/modules/pricing/calculateOrderTotals';
import { isStripeConfigured } from '@/modules/payment/stripe';
import { isPayPalConfigured } from '@/modules/payment/paypal';
import { z } from 'zod';

const schema = z.object({
  countryCode: z.string().default('US'),
  stateCode: z.string().optional(),
  discountCode: z.string().nullable().optional(),
  currencyCode: z.string().optional(),
  email: z.string().email().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = schema.parse(await req.json());
    const token = await getExistingCartToken();
    if (!token) {
      return NextResponse.json({ error: 'Cart is empty' }, { status: 400 });
    }

    const cart = await prisma.cart.findUnique({
      where: { guestToken: token },
      include: { items: true },
    });

    if (!cart || cart.items.length === 0) {
      return NextResponse.json({ error: 'Cart is empty' }, { status: 400 });
    }

    if (body.email || body.discountCode !== undefined || body.currencyCode) {
      await prisma.cart.update({
        where: { id: cart.id },
        data: {
          ...(body.email ? { email: body.email.trim().toLowerCase() } : {}),
          ...(body.discountCode !== undefined
            ? { discountCode: body.discountCode ? body.discountCode.trim().toUpperCase() : null }
            : {}),
          ...(body.currencyCode ? { currencyCode: body.currencyCode.toUpperCase() } : {}),
        },
      });
    }

    const pricing = await calculateOrderTotals({
      items: cart.items.map((i) => ({
        variantId: i.variantId,
        qty: i.qty,
        isOrderBump: i.isOrderBump,
      })),
      currencyCode: body.currencyCode || cart.currencyCode,
      discountCode: body.discountCode !== undefined ? body.discountCode : cart.discountCode,
      countryCode: body.countryCode,
      stateCode: body.stateCode,
    });

    // Reserve stock for 10 minutes (Redis TTL + DB audit record)
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    await setReservationTTL(cart.id, 600);
    await prisma.stockReservation.updateMany({
      where: { cartId: cart.id, status: 'ACTIVE' },
      data: { status: 'EXPIRED' },
    });
    if (pricing.items.length > 0) {
      await prisma.stockReservation.createMany({
        data: pricing.items.map((item) => ({
          cartId: cart.id,
          variantId: item.variantId,
          qtyReserved: item.qty * item.unitsPerBundle,
          expiresAt,
        })),
      });
    }

    return NextResponse.json({
      cartId: cart.id,
      reservedUntil: expiresAt.toISOString(),
      pricing,
      gateways: {
        stripeEnabled: isStripeConfigured(),
        stripePublishableKey: isStripeConfigured()
          ? process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
          : null,
        paypalEnabled: isPayPalConfigured(),
        paypalClientId: isPayPalConfigured() ? process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID : null,
        demoModeAvailable: !isStripeConfigured() && !isPayPalConfigured(),
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Checkout session error' },
      { status: 400 }
    );
  }
}
