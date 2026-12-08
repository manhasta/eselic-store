import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';

function toDayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function calcGrowthPct(current: number, previous: number): number | null {
  if (previous <= 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

export async function GET(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const rangeParam = searchParams.get('range') || '14d';
  const days =
    rangeParam === '7d' ? 7 : rangeParam === '30d' ? 30 : rangeParam === 'all' ? 90 : 14;

  const now = new Date();
  const periodStart = new Date(now);
  periodStart.setUTCHours(0, 0, 0, 0);
  periodStart.setUTCDate(periodStart.getUTCDate() - (days - 1));

  const prevPeriodStart = new Date(periodStart);
  prevPeriodStart.setUTCDate(prevPeriodStart.getUTCDate() - days);

  const [
    allOrders,
    activeProducts,
    draftProducts,
    openTickets,
    recentTickets,
    subscribers,
    recentSubscribers,
    lowStockVariants,
  ] = await Promise.all([
    prisma.order.findMany({
      include: {
        items: true,
        payments: true,
        refunds: true,
        shipments: true,
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.product.count({ where: { status: 'ACTIVE' } }),
    prisma.product.count({ where: { status: 'DRAFT' } }),
    prisma.supportTicket.count({ where: { status: { in: ['OPEN', 'IN_PROGRESS'] } } }),
    prisma.supportTicket.findMany({
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: { id: true, ticketNumber: true, email: true, category: true, status: true, createdAt: true },
    }),
    prisma.newsletterSubscriber.count({ where: { status: 'SUBSCRIBED' } }),
    prisma.newsletterSubscriber.findMany({
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: { id: true, email: true, source: true, createdAt: true },
    }),
    prisma.productVariant.findMany({
      where: { inventoryPolicy: 'DENY', stockQty: { lte: 25 } },
      include: { product: { select: { id: true, title: true, slug: true } } },
      orderBy: { stockQty: 'asc' },
      take: 8,
    }),
  ]);

  const currentOrders =
    rangeParam === 'all'
      ? allOrders
      : allOrders.filter((o) => o.createdAt >= periodStart);

  const prevOrders =
    rangeParam === 'all'
      ? []
      : allOrders.filter((o) => o.createdAt >= prevPeriodStart && o.createdAt < periodStart);

  const isPaidOrder = (o: (typeof allOrders)[number]) =>
    ['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'].includes(o.financialStatus);

  const summarize = (list: typeof allOrders) => {
    const paid = list.filter(isPaidOrder);
    const grossRevenue = paid.reduce((s, o) => s + o.totalUsdCents, 0);
    const refunded = paid.reduce(
      (s, o) => s + o.refunds.reduce((rs, r) => rs + r.amountUsdCents, 0),
      0
    );
    const cogs = paid.reduce(
      (s, o) => s + o.items.reduce((is, item) => is + item.costUsdCents * item.qty, 0),
      0
    );
    const netRevenue = Math.max(0, grossRevenue - refunded);
    const estimatedProfit = Math.max(0, netRevenue - cogs);
    const aov = paid.length > 0 ? Math.round(grossRevenue / paid.length) : 0;
    const bundleOrders = paid.filter((o) =>
      o.items.some((i) => i.unitsPerBundle > 1 || i.isUpsell)
    ).length;
    const bundleAttachRate =
      paid.length > 0 ? Math.round((bundleOrders / paid.length) * 100) : 0;
    const refundRate =
      grossRevenue > 0 ? Math.round((refunded / grossRevenue) * 1000) / 10 : 0;

    return {
      grossRevenue,
      netRevenue,
      refunded,
      estimatedProfit,
      marginPct: netRevenue > 0 ? Math.round((estimatedProfit / netRevenue) * 1000) / 10 : 0,
      totalOrders: list.length,
      paidOrdersCount: paid.length,
      aov,
      bundleAttachRate,
      refundRate,
    };
  };

  const curr = summarize(currentOrders);
  const prev = summarize(prevOrders);

  // Build Daily Time-Series (always padded for continuous X-axis)
  const chartDays = rangeParam === 'all' ? 14 : days;
  const chartStart = new Date(now);
  chartStart.setUTCHours(0, 0, 0, 0);
  chartStart.setUTCDate(chartStart.getUTCDate() - (chartDays - 1));

  const bucketMap = new Map<
    string,
    { date: string; label: string; revenueUsdCents: number; profitUsdCents: number; orders: number }
  >();
  for (let i = 0; i < chartDays; i++) {
    const d = new Date(chartStart);
    d.setUTCDate(chartStart.getUTCDate() + i);
    const key = toDayKey(d);
    const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
    bucketMap.set(key, {
      date: key,
      label,
      revenueUsdCents: 0,
      profitUsdCents: 0,
      orders: 0,
    });
  }

  for (const o of currentOrders.filter(isPaidOrder)) {
    const key = toDayKey(o.createdAt);
    const bucket = bucketMap.get(key);
    if (!bucket) continue;
    const cogs = o.items.reduce((s, i) => s + i.costUsdCents * i.qty, 0);
    const refunded = o.refunds.reduce((s, r) => s + r.amountUsdCents, 0);
    bucket.revenueUsdCents += o.totalUsdCents;
    bucket.profitUsdCents += Math.max(0, o.totalUsdCents - refunded - cogs);
    bucket.orders += 1;
  }

  const timeSeries = Array.from(bucketMap.values());

  // Fulfillment Pipeline counts (across all orders for operational clarity)
  const fulfillmentPipeline = {
    unfulfilled: allOrders.filter(
      (o) => ['UNFULFILLED', 'PROCESSING'].includes(o.fulfillmentStatus) && o.financialStatus === 'PAID'
    ).length,
    shipped: allOrders.filter((o) => o.fulfillmentStatus === 'SHIPPED').length,
    delivered: allOrders.filter((o) => o.fulfillmentStatus === 'DELIVERED').length,
    refundedOrCancelled: allOrders.filter(
      (o) =>
        ['REFUNDED', 'PARTIALLY_REFUNDED'].includes(o.financialStatus) ||
        ['CANCELLED', 'RETURNED'].includes(o.fulfillmentStatus)
    ).length,
  };

  // Payment Method Breakdown
  const methodTotals = new Map<string, { method: string; orders: number; amountUsdCents: number }>();
  const currencyTotals = new Map<string, { code: string; orders: number; amountUsdCents: number }>();

  for (const o of currentOrders.filter(isPaidOrder)) {
    const method = o.payments[0]?.methodType || 'CARD';
    const curM = methodTotals.get(method) || { method, orders: 0, amountUsdCents: 0 };
    curM.orders += 1;
    curM.amountUsdCents += o.totalUsdCents;
    methodTotals.set(method, curM);

    const curC = currencyTotals.get(o.currencyCode) || {
      code: o.currencyCode,
      orders: 0,
      amountUsdCents: 0,
    };
    curC.orders += 1;
    curC.amountUsdCents += o.totalUsdCents;
    currencyTotals.set(o.currencyCode, curC);
  }

  const paymentBreakdown = Array.from(methodTotals.values()).sort(
    (a, b) => b.amountUsdCents - a.amountUsdCents
  );
  const currencyBreakdown = Array.from(currencyTotals.values()).sort(
    (a, b) => b.amountUsdCents - a.amountUsdCents
  );

  // Top Selling Products Leaderboard
  const prodStats = new Map<
    string,
    {
      productId: string | null;
      title: string;
      image: string | null;
      unitsSold: number;
      ordersCount: number;
      revenueUsdCents: number;
      profitUsdCents: number;
    }
  >();

  for (const o of currentOrders.filter(isPaidOrder)) {
    for (const item of o.items) {
      const key = item.productId || item.titleSnapshot;
      const entry = prodStats.get(key) || {
        productId: item.productId,
        title: item.titleSnapshot,
        image: item.imageSnapshot,
        unitsSold: 0,
        ordersCount: 0,
        revenueUsdCents: 0,
        profitUsdCents: 0,
      };
      const lineRev = item.unitPriceUsdCents * item.qty;
      const lineCost = item.costUsdCents * item.qty;
      entry.unitsSold += item.qty * item.unitsPerBundle;
      entry.ordersCount += 1;
      entry.revenueUsdCents += lineRev;
      entry.profitUsdCents += Math.max(0, lineRev - lineCost);
      prodStats.set(key, entry);
    }
  }

  const topProducts = Array.from(prodStats.values())
    .sort((a, b) => b.revenueUsdCents - a.revenueUsdCents)
    .slice(0, 5);

  // Unified Live Activity Feed
  const activityFeed = [
    ...allOrders.slice(0, 5).map((o) => ({
      id: `ord-${o.id}`,
      type: 'ORDER' as const,
      title: `Đơn #${o.orderNumber} (${o.currencyCode})`,
      subtitle: `${o.guestEmail} • $${(o.totalUsdCents / 100).toFixed(2)}`,
      badge: o.financialStatus,
      createdAt: o.createdAt.toISOString(),
    })),
    ...recentTickets.map((t) => ({
      id: `tkt-${t.id}`,
      type: 'TICKET' as const,
      title: `Ticket ${t.ticketNumber} (${t.category})`,
      subtitle: t.email,
      badge: t.status,
      createdAt: t.createdAt.toISOString(),
    })),
    ...recentSubscribers.map((s) => ({
      id: `sub-${s.id}`,
      type: 'SUBSCRIBER' as const,
      title: 'Đăng ký Newsletter mới',
      subtitle: `${s.email} (${s.source})`,
      badge: 'SUBSCRIBED',
      createdAt: s.createdAt.toISOString(),
    })),
  ]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 8);

  return NextResponse.json({
    range: rangeParam,
    kpis: {
      grossRevenueUsdCents: curr.grossRevenue,
      netRevenueUsdCents: curr.netRevenue,
      estimatedProfitUsdCents: curr.estimatedProfit,
      profitMarginPct: curr.marginPct,
      totalOrders: curr.totalOrders,
      paidOrdersCount: curr.paidOrdersCount,
      avgOrderValueUsdCents: curr.aov,
      bundleAttachRatePct: curr.bundleAttachRate,
      refundRatePct: curr.refundRate,
      revenueGrowthPct: rangeParam === 'all' ? null : calcGrowthPct(curr.grossRevenue, prev.grossRevenue),
      ordersGrowthPct: rangeParam === 'all' ? null : calcGrowthPct(curr.paidOrdersCount, prev.paidOrdersCount),
      aovGrowthPct: rangeParam === 'all' ? null : calcGrowthPct(curr.aov, prev.aov),
      activeProducts,
      draftProducts,
      openTickets,
      subscribers,
    },
    timeSeries,
    fulfillmentPipeline,
    paymentBreakdown,
    currencyBreakdown,
    topProducts,
    lowStockVariants,
    recentOrders: allOrders.slice(0, 8),
    activityFeed,
  });
}
