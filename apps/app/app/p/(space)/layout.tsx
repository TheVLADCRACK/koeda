import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { PartnerShell } from '@/components/partner/shell';
import { requirePartnerPage } from '@/lib/partner-page';

export const metadata: Metadata = { manifest: '/p/manifest.webmanifest' };

export default async function PartnerLayout({ children }: { children: ReactNode }) {
  const { session, all, current } = await requirePartnerPage();
  return (
    <PartnerShell space={{ all, current }} userName={session.user.name} userId={session.user.id}>
      {children}
    </PartnerShell>
  );
}
