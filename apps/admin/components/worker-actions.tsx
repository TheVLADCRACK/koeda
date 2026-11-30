'use client';
import { useState, useTransition } from 'react';
import { runWorkerJob } from '@/lib/actions';

/** « Lancer » une tâche ou « Tout abandonner » (C-34) : la demande part au worker, qui l'exécute. */
export function WorkerButton({ job, label }: { job: 'payments.recheck' | 'deletions.execute' | 'monitor.purge' | 'monitor.tick' | 'failed.clear'; label: string }) {
  const [pending, start] = useTransition();
  const [sent, setSent] = useState(false);
  return (
    <button type="button" className="btn btn-secondary btn-sm" disabled={pending || sent} onClick={() => start(async () => { const r = await runWorkerJob(job); setSent(r.ok); setTimeout(() => setSent(false), 8000); })}>
      {sent ? 'Demandé' : label}
    </button>
  );
}
