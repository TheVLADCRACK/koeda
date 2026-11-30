'use client';
import { Alert02Icon, ArrowDown01Icon, BubbleChatIcon, Calendar03Icon, HourglassIcon, Menu01Icon, Notification01Icon, Wrench01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { ConsoleAlert } from '@/lib/data';

const ICONS = { alert: Alert02Icon, hourglass: HourglassIcon, chat: BubbleChatIcon, wrench: Wrench01Icon };
const LONG = { today: "Aujourd'hui", '7d': '7 derniers jours', '30d': '30 derniers jours', '12m': '12 derniers mois', all: 'Depuis le lancement' } as const;

/** Ferme un menu flottant au clic dehors ou sur Échap. */
function useOutside(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const click = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && close();
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('mousedown', click);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('mousedown', click);
      document.removeEventListener('keydown', key);
    };
  }, [open, close]);
  return ref;
}

/** Période de la barre du haut (C-03) : « 30 derniers jours » par défaut, gardée dans l'adresse (?p=). Absente des fiches. */
export function PeriodChip() {
  const path = usePathname();
  const sp = useSearchParams();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useOutside(open, () => setOpen(false));
  if (/^\/agencies\/[^/]+/.test(path) || (path === '/monitoring' && sp.get('code'))) return null;
  const cur = (sp.get('p') ?? '30d') as keyof typeof LONG;
  const go = (p: string) => {
    const q = new URLSearchParams(sp);
    q.set('p', p);
    setOpen(false);
    router.push(`${path}?${q}`);
  };
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button type="button" className="chip" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(!open)}>
        <HugeiconsIcon icon={Calendar03Icon} className="ico" />
        {LONG[cur] ?? LONG['30d']}
        <HugeiconsIcon icon={ArrowDown01Icon} className="ico" />
      </button>
      {open && (
        <div className="pop" role="listbox" style={{ right: 0, top: 40, width: 220, zIndex: 30 }}>
          {(Object.keys(LONG) as (keyof typeof LONG)[]).map((k) => (
            <button key={k} type="button" role="option" aria-selected={k === cur} className={`it${k === cur ? ' hl' : ''}`} style={{ width: '100%', border: 0, background: undefined, cursor: 'pointer', font: 'inherit', textAlign: 'left' }} onClick={() => go(k)}>
              {LONG[k]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Cloche (C-03) : les alertes à traiter, avec leur lien. */
export function AlertBell({ alerts }: { alerts: ConsoleAlert[] }) {
  const [open, setOpen] = useState(false);
  const ref = useOutside(open, () => setOpen(false));
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button type="button" className="ibtn" aria-label={`Alertes à traiter : ${alerts.length}`} aria-expanded={open} onClick={() => setOpen(!open)} style={{ position: 'relative' }}>
        <HugeiconsIcon icon={Notification01Icon} className="ico" />
        {alerts.length > 0 && <span className="badge num">{alerts.length}</span>}
      </button>
      {open && (
        <div className="pop" style={{ right: 0, top: 44, width: 360, zIndex: 30, padding: 0 }}>
          <div className="card-h"><h3>Alertes à traiter</h3>{alerts.length > 0 && <span className="cnt red" style={{ margin: 0 }}>{alerts.length}</span>}</div>
          <AlertList alerts={alerts} onPick={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}

/** Liste « Alertes à traiter » (C-03), partagée par la cloche et la vue d'ensemble. */
export function AlertList({ alerts, onPick }: { alerts: ConsoleAlert[]; onPick?: () => void }) {
  if (!alerts.length) return <p className="muted" style={{ padding: '12px 16px', margin: 0, fontSize: 13 }}>Rien à traiter.</p>;
  return (
    <div className="alist">
      {alerts.map((x, i) => (
        <div key={i} className={`ai ${x.tone}`}>
          <HugeiconsIcon icon={ICONS[x.icon]} className="ico" style={{ width: 16, height: 16 }} />
          <div className="grow"><b>{x.title}</b><div className="muted">{x.sub}</div></div>
          <Link className="link" href={x.href} onClick={onPick}>{x.cta}</Link>
        </div>
      ))}
    </div>
  );
}

/** Menu mobile (C-03, format mobile) : le menu latéral dans un tiroir. */
export function MobileMenu({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const path = usePathname();
  useEffect(() => ref.current?.close(), [path]);
  return (
    <>
      <button type="button" className="ibtn" aria-label="Menu" onClick={() => ref.current?.showModal()}><HugeiconsIcon icon={Menu01Icon} className="ico" /></button>
      <dialog ref={ref} className="mdrawer" aria-label="Menu" onClick={(e) => e.target === ref.current && ref.current.close()}>
        {children}
      </dialog>
    </>
  );
}
