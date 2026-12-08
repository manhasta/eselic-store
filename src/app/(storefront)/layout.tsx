import React from 'react';
import { SiteChrome } from '@/components/SiteChrome';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export default async function StorefrontLayout({ children }: { children: React.ReactNode }) {
  let announcementText = 'Welcome to our store — Free Worldwide Shipping on orders $35+';
  try {
    const cms = await prisma.cmsSection.findUnique({ where: { key: 'announcement_bar' } });
    const content = cms?.content as { text?: string } | null;
    if (content?.text) announcementText = content.text;
  } catch {
    // fallback if DB unavailable at build time
  }

  return <SiteChrome announcementText={announcementText}>{children}</SiteChrome>;
}
