import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentSession } from '@/lib/auth';

export async function GET() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const orders = await prisma.order.findMany({
    where: {
      OR: [{ userId: session.userId }, { guestEmail: session.email }],
    },
    include: {
      items: true,
      shipments: { include: { events: { orderBy: { occurredAt: 'desc' } } } },
    },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json({ orders });
}
