import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { checkRateLimit } from '@/lib/redis';
import { getCurrentSession } from '@/lib/auth';
import { TicketCategory } from '@prisma/client';
import { z } from 'zod';

const schema = z.object({
  email: z.string().email(),
  category: z.enum(['tracking', 'cancel', 'damaged', 'others']),
  name: z.string().max(100).optional(),
  message: z.string().max(3000).optional(),
  orderNumber: z.string().max(40).optional(),
});

const categoryMap: Record<string, TicketCategory> = {
  tracking: TicketCategory.TRACKING,
  cancel: TicketCategory.CANCEL_CHANGE,
  damaged: TicketCategory.DAMAGED_WRONG,
  others: TicketCategory.OTHERS,
};

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for') || 'local';
  if (!(await checkRateLimit(`ticket:${ip}`, 10, 300))) {
    return NextResponse.json({ error: 'Too many submissions. Please wait a few minutes.' }, { status: 429 });
  }

  try {
    const body = schema.parse(await req.json());
    const session = await getCurrentSession();
    const email = body.email.trim().toLowerCase();

    // Auto-link latest order for this email to speed up agent resolution
    const matchedOrder = await prisma.order.findFirst({
      where: {
        guestEmail: email,
        ...(body.orderNumber ? { orderNumber: body.orderNumber.replace(/^#/, '').toUpperCase() } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });

    const ticketNumber = `TKT-${Math.floor(100000 + Math.random() * 900000)}`;
    const ticket = await prisma.supportTicket.create({
      data: {
        ticketNumber,
        email,
        customerName: body.name?.trim() || null,
        userId: session?.userId ?? null,
        orderId: matchedOrder?.id ?? null,
        category: categoryMap[body.category],
        messages: {
          create: {
            senderType: 'CUSTOMER',
            body: body.message?.trim() || `Support inquiry (${body.category})`,
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      ticketNumber: ticket.ticketNumber,
      linkedOrderNumber: matchedOrder?.orderNumber ?? null,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to submit ticket' },
      { status: 400 }
    );
  }
}
