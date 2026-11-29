import type { ReactNode } from 'react';
import { AppShell } from '@/components/shell/app-shell';
import { requireStep } from '@/lib/onboarding-page';

export default async function AppLayout({ children }: { children: ReactNode }) {
  const { session, membership } = await requireStep('done');
  return (
    <AppShell membership={membership!} userName={session.user.name}>
      {children}
    </AppShell>
  );
}
