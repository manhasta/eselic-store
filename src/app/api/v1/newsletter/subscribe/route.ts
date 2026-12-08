import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

const schema = z.object({
  email: z.string().email(),
  source: z.string().default('FOOTER'),
});

export async function POST(req: NextRequest) {
  try {
    const body = schema.parse(await req.json());
    const email = body.email.trim().toLowerCase();

    await prisma.newsletterSubscriber.upsert({
      where: { email },
      update: { status: 'SUBSCRIBED', source: body.source },
      create: { email, source: body.source, status: 'SUBSCRIBED' },
    });

    return NextResponse.json({
      subscribed: true,
      welcomeCode: 'WELCOME',
      message: 'Subscribed! Use code WELCOME for 10% off your first order.',
    });
  } catch {
    return NextResponse.json({ error: 'Please provide a valid email address.' }, { status: 400 });
  }
}
