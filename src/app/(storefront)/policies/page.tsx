import React from 'react';
import { prisma } from '@/lib/prisma';
import { PoliciesClient } from '@/components/PoliciesClient';

export const dynamic = 'force-dynamic';

export default async function PoliciesPage() {
  const policies = await prisma.policyPage.findMany();
  return <PoliciesClient policies={policies} />;
}
