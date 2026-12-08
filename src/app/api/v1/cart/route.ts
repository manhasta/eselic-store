import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentSession, getOrCreateCartToken } from '@/lib/auth';
import { calculateOrderTotals } from '@/modules/pricing/calculateOrderTotals';
import { z } from 'zod';

async function loadOrCreateCart() {
  const token = await getOrCreateCartToken();
  const session = await getCurrentSession();

  let cart = await prisma.cart.findUnique({
    where: { guestToken: token },
    include: {
      items: {
        include: {
          variant: {
            include: {
              product: { include: { media: { orderBy: { position: 'asc' }, take: 1 } } },
            },
          },
        },
        orderBy: { createdAt: 'asc' },
      },
    },
  });

  if (!cart) {
    cart = await prisma.cart.create({
      data: {
        guestToken: token,
        userId: session?.userId ?? null,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
      include: {
        items: {
          include: {
            variant: {
              include: {
                product: { include: { media: { orderBy: { position: 'asc' }, take: 1 } } },
              },
            },
          },
        },
      },
    });
  } else if (session?.userId && !cart.userId) {
    await prisma.cart.update({
      where: { id: cart.id },
      data: { userId: session.userId },
    });
  }

  return cart;
}

async function buildCartResponse(cart: Awaited<ReturnType<typeof loadOrCreateCart>>) {
  const pricing = await calculateOrderTotals({
    items: cart.items.map((i) => ({
      variantId: i.variantId,
      qty: i.qty,
      isOrderBump: i.isOrderBump,
    })),
    currencyCode: cart.currencyCode,
    discountCode: cart.discountCode,
  });

  const orderBump = await prisma.upsellRule.findFirst({
    where: { isActive: true, placement: 'CHECKOUT_BUMP' },
    include: {
      offerVariant: {
        include: {
          product: { include: { media: { orderBy: { position: 'asc' }, take: 1 } } },
        },
      },
    },
    orderBy: { priority: 'asc' },
  });

  return {
    cartId: cart.id,
    currencyCode: cart.currencyCode,
    discountCode: cart.discountCode,
    email: cart.email,
    itemCount: pricing.items.reduce((sum, i) => sum + i.qty, 0),
    pricing,
    orderBump: orderBump
      ? {
          id: orderBump.id,
          headline: orderBump.headline,
          description: orderBump.description,
          discountPercent: orderBump.discountPercent,
          variantId: orderBump.offerVariant.id,
          title: orderBump.offerVariant.product.title,
          image: orderBump.offerVariant.product.media[0]?.url || '',
          originalPriceUsdCents: orderBump.offerVariant.priceUsdCents,
          offerPriceUsdCents: Math.round(
            (orderBump.offerVariant.priceUsdCents * (100 - orderBump.discountPercent)) / 100
          ),
          alreadyInCart: cart.items.some((i) => i.variantId === orderBump.offerVariant.id),
        }
      : null,
  };
}

export async function GET() {
  const cart = await loadOrCreateCart();
  return NextResponse.json(await buildCartResponse(cart));
}

const addItemSchema = z.object({
  variantId: z.string().min(1),
  qty: z.number().int().min(1).max(99).default(1),
  isOrderBump: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = addItemSchema.parse(await req.json());
    const cart = await loadOrCreateCart();

    const variant = await prisma.productVariant.findUnique({
      where: { id: body.variantId },
    });
    if (!variant || !variant.isActive) {
      return NextResponse.json({ error: 'Variant not found' }, { status: 404 });
    }

    await prisma.cartItem.upsert({
      where: { cartId_variantId: { cartId: cart.id, variantId: body.variantId } },
      update: { qty: { increment: body.qty }, isOrderBump: body.isOrderBump ?? false },
      create: {
        cartId: cart.id,
        variantId: body.variantId,
        qty: body.qty,
        isOrderBump: body.isOrderBump ?? false,
      },
    });

    const refreshed = await loadOrCreateCart();
    return NextResponse.json(await buildCartResponse(refreshed));
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Invalid cart payload' },
      { status: 400 }
    );
  }
}

const patchCartSchema = z.object({
  variantId: z.string().optional(),
  qty: z.number().int().min(0).max(99).optional(),
  currencyCode: z.string().min(3).max(3).optional(),
  discountCode: z.string().max(32).nullable().optional(),
  email: z.string().email().optional(),
});

export async function PATCH(req: NextRequest) {
  try {
    const body = patchCartSchema.parse(await req.json());
    const cart = await loadOrCreateCart();

    if (body.variantId !== undefined && body.qty !== undefined) {
      if (body.qty <= 0) {
        await prisma.cartItem.deleteMany({
          where: { cartId: cart.id, variantId: body.variantId },
        });
      } else {
        await prisma.cartItem.updateMany({
          where: { cartId: cart.id, variantId: body.variantId },
          data: { qty: body.qty },
        });
      }
    }

    if (
      body.currencyCode !== undefined ||
      body.discountCode !== undefined ||
      body.email !== undefined
    ) {
      await prisma.cart.update({
        where: { id: cart.id },
        data: {
          ...(body.currencyCode ? { currencyCode: body.currencyCode.toUpperCase() } : {}),
          ...(body.discountCode !== undefined
            ? { discountCode: body.discountCode ? body.discountCode.trim().toUpperCase() : null }
            : {}),
          ...(body.email ? { email: body.email.trim().toLowerCase() } : {}),
        },
      });
    }

    const refreshed = await loadOrCreateCart();
    return NextResponse.json(await buildCartResponse(refreshed));
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to update cart' },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const variantId = searchParams.get('variantId');
  const cart = await loadOrCreateCart();

  if (variantId) {
    await prisma.cartItem.deleteMany({ where: { cartId: cart.id, variantId } });
  } else {
    await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
  }

  const refreshed = await loadOrCreateCart();
  return NextResponse.json(await buildCartResponse(refreshed));
}
