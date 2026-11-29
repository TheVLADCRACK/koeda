import type { ReactNode } from 'react';
import { ConsoleShell } from '@/components/shell';
import { activeMaintenance } from '@/lib/data';
import { requireAdmin } from '@/lib/guard';

export default async function ConsoleLayout({ children }: { children: ReactNode }) {
  const admin = await requireAdmin();
  const [m] = await activeMaintenance();
  return (
    <ConsoleShell admin={admin} maintenance={m ? `${m.scope === 'platform' ? 'Toute la plateforme' : 'Paiements'} · ${m.message.fr}` : null}>
      {children}
    </ConsoleShell>
  );
}
