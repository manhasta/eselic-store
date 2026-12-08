import React from 'react';
import { prisma } from '@/lib/prisma';
import { HomeClient } from '@/components/HomeClient';

export const dynamic = 'force-dynamic';

const FALLBACK_BANNERS = [
  {
    src: 'https://cdn.bettamax.com/prod/2026-07-06/b8a3ed53-027d-470e-ad53-fe2e00ba12b6.png',
    alt: "The Most Satisfying Click You'll Ever Carry — Frog Mechanical Switch Fidget Keychain",
    href: '/products/keycap-fidgets-toy',
  },
  {
    src: 'https://cdn.bettamax.com/prod/2026-07-27/chatgptimage16_33_3227thg72026.png',
    alt: 'Crisp Tactile Feedback — Seagull Mechanical Switch Fidget Keychain',
    href: '/products/switch-fidget',
  },
];

export default async function HomePage() {
  const [bestSellers, heroCms, videoCms] = await Promise.all([
    prisma.product.findMany({
      where: { status: 'ACTIVE', isBestSeller: true },
      include: {
        media: { orderBy: { position: 'asc' } },
        variants: { where: { isActive: true }, orderBy: { position: 'asc' } },
      },
      orderBy: { position: 'asc' },
      take: 8,
    }),
    prisma.cmsSection.findUnique({ where: { key: 'hero_banners' } }),
    prisma.cmsSection.findUnique({ where: { key: 'homepage_video' } }),
  ]);

  const banners = Array.isArray(heroCms?.content)
    ? (heroCms.content as Array<{ src: string; alt: string; href: string }>)
    : FALLBACK_BANNERS;
  const video = (videoCms?.content as { youtubeId?: string; poster?: string } | null) || {};

  return (
    <HomeClient
      banners={banners}
      bestSellers={bestSellers}
      youtubeId={video.youtubeId || 'C4vK48SLzFI'}
      youtubePoster={video.poster || 'https://i.ytimg.com/vi/C4vK48SLzFI/maxresdefault.jpg'}
    />
  );
}
