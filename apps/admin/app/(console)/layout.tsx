import type { ReactNode } from 'react';
import { ConsoleShell } from '@/components/shell';
import { activeMaintenance, loadAlerts, navCounts } from '@/lib/data';
import { requireAdmin } from '@/lib/guard';

export default async function ConsoleLayout({ children }: { children: ReactNode }) {
  const admin = await requireAdmin();
  const [m] = await activeMaintenance();
  return (
    <ConsoleShell admin={admin} counts={await navCounts()} alerts={await loadAlerts()} maintenance={m ? `${({ platform: 'Toute la plateforme', payments: 'Paiements', backoffice: 'Back-office', partner: 'Espace partenaire', driver: 'App livreur' } as const)[m.scope]} · ${m.message.fr}` : null}>
      {children}
    </ConsoleShell>
  );
}
