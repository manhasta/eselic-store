import { prisma } from '@/lib/prisma';
import { DiscountType, InventoryPolicy } from '@prisma/client';
import { convertUsdCentsToDisplayCents } from '@/lib/currency';

export interface PricedLineItem {
  variantId: string;
  productId: string;
  slug: string;
  sku: string;
  title: string;
  variantLabel: string;
  image: string;
  qty: number;
  unitsPerBundle: number;
  unitPriceUsdCents: number;
  compareAtUsdCents: number;
  costUsdCents: number;
  lineTotalUsdCents: number;
  isOrderBump: boolean;
}

export interface OrderPricingResult {
  items: PricedLineItem[];
  currencyCode: string;
  fxRate: number;
  subtotalUsdCents: number;
  discountUsdCents: number;
  discountCode: string | null;
  discountId: string | null;
  discountDescription: string | null;
  shippingUsdCents: number;
  shippingMethodName: string;
  freeShippingThresholdUsdCents: number | null;
  taxUsdCents: number;
  taxLabel: string | null;
  totalUsdCents: number;
  totalDisplayCents: number;
  stockIssues: string[];
}

export async function calculateOrderTotals(params: {
  items: Array<{ variantId: string; qty: number; isOrderBump?: boolean }>;
  currencyCode?: string;
  discountCode?: string | null;
  countryCode?: string;
  stateCode?: string | null;
}): Promise<OrderPricingResult> {
  const country = (params.countryCode || 'US').toUpperCase();
  const state = (params.stateCode || '').toUpperCase();

  const variantIds = params.items.map((i) => i.variantId);
  const variants = await prisma.productVariant.findMany({
    where: { id: { in: variantIds }, isActive: true },
    include: {
      product: {
        include: { media: { orderBy: { position: 'asc' }, take: 1 } },
      },
    },
  });
  const variantMap = new Map(variants.map((v) => [v.id, v]));

  // Active order bump discount lookup
  const bumpRules = await prisma.upsellRule.findMany({
    where: { isActive: true, placement: 'CHECKOUT_BUMP' },
  });
  const bumpDiscountMap = new Map(bumpRules.map((r) => [r.offerVariantId, r.discountPercent]));

  const pricedItems: PricedLineItem[] = [];
  const stockIssues: string[] = [];

  for (const input of params.items) {
    const v = variantMap.get(input.variantId);
    if (!v || input.qty <= 0) continue;

    const neededUnits = input.qty * v.unitsPerBundle;
    if (v.inventoryPolicy === InventoryPolicy.DENY && v.stockQty < neededUnits) {
      stockIssues.push(`${v.product.title} (${v.label}) only has ${v.stockQty} units left.`);
    }

    let unitPrice = v.priceUsdCents;
    if (input.isOrderBump && bumpDiscountMap.has(v.id)) {
      const pct = bumpDiscountMap.get(v.id)!;
      unitPrice = Math.max(0, Math.round((unitPrice * (100 - pct)) / 100));
    }

    pricedItems.push({
      variantId: v.id,
      productId: v.productId,
      slug: v.product.slug,
      sku: v.sku,
      title: v.product.title,
      variantLabel: v.label,
      image: v.product.media[0]?.url || '',
      qty: input.qty,
      unitsPerBundle: v.unitsPerBundle,
      unitPriceUsdCents: unitPrice,
      compareAtUsdCents: v.compareAtUsdCents,
      costUsdCents: v.costUsdCents,
      lineTotalUsdCents: unitPrice * input.qty,
      isOrderBump: Boolean(input.isOrderBump),
    });
  }

  const subtotalUsdCents = pricedItems.reduce((sum, i) => sum + i.lineTotalUsdCents, 0);

  // Currency resolution
  const currencyRow = await prisma.currency.findUnique({
    where: { code: (params.currencyCode || 'USD').toUpperCase() },
  });
  const currencyCode = currencyRow?.code || 'USD';
  const fxRate = currencyRow?.rateFromUsd || 1;

  // Shipping zone & rate calculation
  const zones = await prisma.shippingZone.findMany({
    include: { rates: true },
  });
  const matchedZone =
    zones.find((z) => z.countries.includes(country)) ||
    zones.find((z) => z.countries.includes('*'));
  const defaultRate =
    matchedZone?.rates.find((r) => r.isDefault) || matchedZone?.rates[0];

  let shippingUsdCents = defaultRate ? defaultRate.priceUsdCents : 499;
  const freeThreshold = defaultRate?.freeAboveUsdCents ?? 3500;
  let shippingMethodName = defaultRate?.name || 'Standard Tracked Shipping';

  if (freeThreshold && subtotalUsdCents >= freeThreshold) {
    shippingUsdCents = 0;
    shippingMethodName = `${shippingMethodName} (Free Unlocked)`;
  }

  // Discount evaluation
  let discountUsdCents = 0;
  let appliedCode: string | null = null;
  let appliedDiscountId: string | null = null;
  let discountDescription: string | null = null;

  if (params.discountCode && params.discountCode.trim()) {
    const code = params.discountCode.trim().toUpperCase();
    const discount = await prisma.discount.findUnique({ where: { code } });
    const now = new Date();
    const isValid =
      discount &&
      discount.isActive &&
      (!discount.startsAt || discount.startsAt <= now) &&
      (!discount.endsAt || discount.endsAt >= now) &&
      (discount.usageLimit === null || discount.usageCount < discount.usageLimit) &&
      subtotalUsdCents >= discount.minSubtotalCents;

    if (isValid) {
      appliedCode = discount.code;
      appliedDiscountId = discount.id;
      discountDescription = discount.description;

      if (discount.type === DiscountType.PERCENT) {
        discountUsdCents = Math.round((subtotalUsdCents * discount.value) / 100);
        if (discount.maxDiscountCents && discountUsdCents > discount.maxDiscountCents) {
          discountUsdCents = discount.maxDiscountCents;
        }
      } else if (discount.type === DiscountType.FIXED_USD) {
        discountUsdCents = Math.min(subtotalUsdCents, discount.value);
      } else if (discount.type === DiscountType.FREE_SHIPPING) {
        shippingUsdCents = 0;
        discountDescription = 'Free Worldwide Shipping';
      }
    }
  }

  // Regional Tax Rules (ready to delegate to Stripe Tax when ENABLE_STRIPE_TAX=true)
  let taxUsdCents = 0;
  let taxLabel: string | null = null;

  if (process.env.ENABLE_STRIPE_TAX !== 'true') {
    const taxRule =
      (state
        ? await prisma.taxRule.findFirst({
            where: { countryCode: country, stateCode: state, isActive: true },
          })
        : null) ||
      (await prisma.taxRule.findFirst({
        where: { countryCode: country, stateCode: '', isActive: true },
      })) ||
      (await prisma.taxRule.findFirst({
        where: { countryCode: '*', isActive: true },
      }));

    if (taxRule && taxRule.ratePercent > 0 && !taxRule.isInclusive) {
      const taxableBase = Math.max(0, subtotalUsdCents - discountUsdCents);
      taxUsdCents = Math.round((taxableBase * taxRule.ratePercent) / 100);
      taxLabel = `${taxRule.name} (${taxRule.ratePercent}%)`;
    }
  }

  const totalUsdCents = Math.max(0, subtotalUsdCents - discountUsdCents + shippingUsdCents + taxUsdCents);
  const totalDisplayCents = convertUsdCentsToDisplayCents(totalUsdCents, fxRate);

  return {
    items: pricedItems,
    currencyCode,
    fxRate,
    subtotalUsdCents,
    discountUsdCents,
    discountCode: appliedCode,
    discountId: appliedDiscountId,
    discountDescription,
    shippingUsdCents,
    shippingMethodName,
    freeShippingThresholdUsdCents: freeThreshold,
    taxUsdCents,
    taxLabel,
    totalUsdCents,
    totalDisplayCents,
    stockIssues,
  };
}
