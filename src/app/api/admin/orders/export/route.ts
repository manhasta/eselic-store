import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';

function csvEscape(val: unknown): string {
  const str = String(val ?? '');
  return `"${str.replace(/"/g, '""')}"`;
}

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const orders = await prisma.order.findMany({
    where: { financialStatus: 'PAID' },
    include: { items: { include: { variant: true } } },
    orderBy: { createdAt: 'desc' },
    take: 500,
  });

  const headers = [
    'OrderNumber',
    'Email',
    'Phone',
    'FirstName',
    'LastName',
    'Address1',
    'City',
    'State',
    'Zip',
    'Country',
    'SKU',
    'SupplierSKU',
    'ProductTitle',
    'Variant',
    'Qty',
    'TotalUnits',
    'TotalUSD',
    'FulfillmentStatus',
  ];

  const rows: string[] = [headers.join(',')];
  for (const order of orders) {
    const addr = (order.shippingAddress || {}) as Record<string, string>;
    for (const item of order.items) {
      rows.push(
        [
          order.orderNumber,
          order.guestEmail,
          order.phone || '',
          addr.firstName || '',
          addr.lastName || '',
          addr.address1 || '',
          addr.city || '',
          addr.state || '',
          addr.zip || '',
          addr.country || 'US',
          item.skuSnapshot,
          item.variant?.supplierSku || '',
          item.titleSnapshot,
          item.variantLabelSnapshot,
          item.qty,
          item.qty * item.unitsPerBundle,
          (order.totalUsdCents / 100).toFixed(2),
          order.fulfillmentStatus,
        ]
          .map(csvEscape)
          .join(',')
      );
    }
  }

  return new NextResponse(rows.join('\n'), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="eselic-fulfillment-orders.csv"',
    },
  });
}
