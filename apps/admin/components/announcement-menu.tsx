'use client';
import { MoreHorizontalIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { relaunchAnnouncement, stopAnnouncement } from '@/lib/announcements';

/** « ⋯ » d'un message (C-31) : modifier (brouillon), arrêter (en cours, programmé), relancer (copie en brouillon). */
export function AnnouncementMenu({ id, state }: { id: string; state: 'live' | 'scheduled' | 'draft' | 'done' }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const click = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', click);
    return () => document.removeEventListener('mousedown', click);
  }, [open]);
  return (
    <div ref={ref} style={{ position: 'relative', display: 'inline-block' }}>
      <button type="button" className="ibtn" aria-label="Actions" aria-expanded={open} disabled={pending} onClick={() => setOpen(!open)}><HugeiconsIcon icon={MoreHorizontalIcon} className="ico" /></button>
      {open && (
        <div className="pop" style={{ right: 0, top: 40, width: 220, zIndex: 30, textAlign: 'left' }}>
          {state === 'draft' && <Link className="it" href={`/alerts/${id}`}>Modifier</Link>}
          {(state === 'live' || state === 'scheduled') && (
            <button type="button" className="it" style={{ color: 'var(--danger-text)' }} onClick={() => window.confirm('Arrêter ce message ? Il disparaît aussitôt des agences.') && start(async () => void (await stopAnnouncement(id), setOpen(false)))}>Arrêter</button>
          )}
          <button type="button" className="it" onClick={() => start(async () => { const r = await relaunchAnnouncement(id); if (r.ok) router.push(`/alerts/${r.id}`); })}>Relancer (copie)</button>
        </div>
      )}
    </div>
  );
}
