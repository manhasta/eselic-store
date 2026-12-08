import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';
import { z } from 'zod';

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const [sections, policies] = await Promise.all([
    prisma.cmsSection.findMany({ orderBy: { key: 'asc' } }),
    prisma.policyPage.findMany({ orderBy: { slug: 'asc' } }),
  ]);

  return NextResponse.json({ sections, policies });
}

const updateCmsSchema = z.object({
  announcementText: z.string().min(1).optional(),
  youtubeId: z.string().min(3).optional(),
  heroBanners: z
    .array(z.object({ src: z.string(), alt: z.string(), href: z.string() }))
    .optional(),
  policy: z
    .object({
      slug: z.string(),
      title: z.string(),
      content: z.string(),
    })
    .optional(),
});

export async function PUT(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  try {
    const body = updateCmsSchema.parse(await req.json());

    if (body.announcementText !== undefined) {
      await prisma.cmsSection.upsert({
        where: { key: 'announcement_bar' },
        update: { content: { text: body.announcementText, enabled: true } },
        create: {
          key: 'announcement_bar',
          title: 'Announcement Bar',
          content: { text: body.announcementText, enabled: true },
        },
      });
    }

    if (body.youtubeId !== undefined) {
      await prisma.cmsSection.upsert({
        where: { key: 'homepage_video' },
        update: {
          content: {
            youtubeId: body.youtubeId,
            poster: `https://i.ytimg.com/vi/${body.youtubeId}/maxresdefault.jpg`,
          },
        },
        create: {
          key: 'homepage_video',
          title: 'Why You Will Love It Video',
          content: {
            youtubeId: body.youtubeId,
            poster: `https://i.ytimg.com/vi/${body.youtubeId}/maxresdefault.jpg`,
          },
        },
      });
    }

    if (body.heroBanners) {
      await prisma.cmsSection.upsert({
        where: { key: 'hero_banners' },
        update: { content: body.heroBanners },
        create: {
          key: 'hero_banners',
          title: 'Hero Banners',
          content: body.heroBanners,
        },
      });
    }

    if (body.policy) {
      await prisma.policyPage.upsert({
        where: { slug: body.policy.slug },
        update: {
          title: body.policy.title,
          content: body.policy.content,
          version: { increment: 1 },
        },
        create: {
          slug: body.policy.slug,
          title: body.policy.title,
          content: body.policy.content,
        },
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to update CMS' },
      { status: 400 }
    );
  }
}
