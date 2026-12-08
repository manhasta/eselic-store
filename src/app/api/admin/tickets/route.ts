import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';
import { TicketStatus } from '@prisma/client';
import { z } from 'zod';

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const tickets = await prisma.supportTicket.findMany({
    include: {
      order: { select: { orderNumber: true, financialStatus: true, fulfillmentStatus: true } },
      messages: { orderBy: { createdAt: 'asc' } },
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  return NextResponse.json({ tickets });
}

const replySchema = z.object({
  ticketId: z.string().min(1),
  reply: z.string().min(1),
  status: z.enum(['OPEN', 'IN_PROGRESS', 'WAITING_CUSTOMER', 'RESOLVED', 'CLOSED']).optional(),
});

export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  try {
    const body = replySchema.parse(await req.json());
    await prisma.ticketMessage.create({
      data: {
        ticketId: body.ticketId,
        senderType: 'ADMIN',
        body: body.reply.trim(),
      },
    });

    if (body.status) {
      await prisma.supportTicket.update({
        where: { id: body.ticketId },
        data: { status: body.status as TicketStatus },
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to reply' },
      { status: 400 }
    );
  }
}
