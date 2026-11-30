'use client';

import {
  Analytics01Icon, Archive02Icon, DashboardSquare01Icon, HandshakeIcon, Invoice01Icon, KanbanIcon, MoneySend01Icon,
  Motorbike02Icon, Wallet01Icon, WarehouseIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import s from './demo.module.css';

// Données fictives (quartiers de Douala et Yaoundé, montants en FCFA). Jamais de vraies données ni d'appel à l'app.
export type Status = 'pending' | 'sent' | 'progress' | 'done' | 'failed' | 'cancel';
export const STATUS: Record<Status, { fr: string; en: string; cls: string; dot: string }> = {
  pending: { fr: 'En attente', en: 'Pending', cls: s['s-pending']!, dot: 'var(--warning)' },
  sent: { fr: 'Lancée', en: 'Sent', cls: s['s-sent']!, dot: 'var(--violet)' },
  progress: { fr: 'En cours', en: 'In progress', cls: s['s-progress']!, dot: 'var(--info)' },
  done: { fr: 'Livrée', en: 'Delivered', cls: s['s-done']!, dot: 'var(--success)' },
  failed: { fr: 'Échec', en: 'Failed', cls: s['s-failed']!, dot: 'var(--danger)' },
  cancel: { fr: 'Annulée', en: 'Cancelled', cls: s['s-cancel']!, dot: 'var(--neutral)' },
};

export type Order = { id: number; partner: string; product: string; place: string; amount: number; fee: number; driver: string; status: Status };
export const ORDERS: Omit<Order, 'id' | 'status'>[] = [
  { partner: 'Bella Mode', product: 'Robe wax × 1', place: 'Akwa, face Douala Bercy', amount: 18500, fee: 1500, driver: 'Paul' },
  { partner: 'TechZone 237', product: 'Powerbank 20 000 mAh', place: 'Jouvence', amount: 13900, fee: 1000, driver: 'Aïcha' },
  { partner: 'Mama Cosmétiques', product: 'Crème karité × 3', place: 'Bonamoussadi, carrefour Kotto', amount: 9000, fee: 1500, driver: 'Serge' },
  { partner: 'Shoes Bastos', product: 'Baskets T42', place: 'Bastos, ambassade du Nigeria', amount: 24000, fee: 2000, driver: 'Paul' },
  { partner: 'Délices de Mvog-Mbi', product: 'Plateau poulet DG', place: 'Mvog-Mbi, marché', amount: 7500, fee: 1000, driver: 'Aïcha' },
  { partner: 'Bella Mode', product: 'Sac à main cuir', place: 'Makepe, BBC', amount: 15000, fee: 1500, driver: 'Serge' },
  { partner: 'TechZone 237', product: 'Écouteurs sans fil', place: 'Essos, Total', amount: 12900, fee: 1000, driver: 'Paul' },
  { partner: 'Pharma Plus', product: 'Kit premiers soins', place: 'Ngousso, hôpital', amount: 6500, fee: 1000, driver: 'Aïcha' },
];

export const fcfa = (n: number, lang: 'fr' | 'en' = 'fr') => `${new Intl.NumberFormat(lang === 'fr' ? 'fr-FR' : 'en-US').format(n).replace(/ | /g, ' ')} F`;

/** Tic d'animation : seulement quand la démo est visible, l'onglet actif et le mouvement accepté. */
export function useTicker(ms: number, onTick: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const tick = useEffectEvent(onTick);
  const [reduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    if (reduced || !ref.current) return;
    let visible = false;
    let id: ReturnType<typeof setInterval> | undefined;
    const sync = () => {
      const run = visible && document.visibilityState === 'visible';
      if (run && !id) id = setInterval(() => tick(), ms);
      if (!run && id) {
        clearInterval(id);
        id = undefined;
      }
    };
    const io = new IntersectionObserver((es) => ((visible = es[0]?.isIntersecting ?? false), sync()), { threshold: 0.2 });
    io.observe(ref.current);
    document.addEventListener('visibilitychange', sync);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', sync);
      if (id) clearInterval(id);
    };
  }, [ms, reduced]);
  return { ref, reduced };
}

/** Compteur animé (montant qui se met à jour). */
export function useCount(target: number, reduced: boolean) {
  const [v, setV] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const step = (t: number) => {
      const k = reduced ? 1 : Math.min(1, (t - start) / 700);
      setV(Math.round(a + (target - a) * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(step);
      else from.current = target;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, reduced]);
  return v;
}

const NAV = [
  ['COMMANDES', [[DashboardSquare01Icon, 'Tableau de bord', 'Dashboard', 'dash'], [KanbanIcon, 'Pipeline', 'Pipeline', 'pipeline'], [Archive02Icon, 'Archives', 'Archive', 'arch']]],
  ['ARGENT', [[Wallet01Icon, 'Caisse', 'Cash desk', 'cash'], [Invoice01Icon, 'Relevés', 'Statements', 'stat'], [MoneySend01Icon, 'Reversements', 'Payouts', 'pay']]],
  ['RÉSEAU', [[HandshakeIcon, 'Partenaires', 'Merchants', 'part'], [Motorbike02Icon, 'Livreurs', 'Riders', 'drv'], [WarehouseIcon, 'Stock', 'Stock', 'stock']]],
  ['PILOTAGE', [[Analytics01Icon, 'Statistiques', 'Statistics', 'stats']]],
] as const;

/** Cadre de l'app web (barre latérale sur grand écran, en-tête mobile sur téléphone : la vraie version mobile). */
export function AppFrame({ active, lang, title, children, badge }: { active: string; lang: 'fr' | 'en'; title: string; children: ReactNode; badge?: number }) {
  return (
    <div className={s.frame}>
      <div className={s.chrome} aria-hidden="true">
        <i /><i /><i />
        <span className={s.url}>app.koeda.nerix.site</span>
      </div>
      <div className={s.app}>
        <aside className={s.side} aria-hidden="true">
          <div className={s.ag}>
            <span className={s.agLogo}>KL</span>
            <div><b>Koeda Livraison</b><span>Yaoundé</span></div>
          </div>
          {NAV.map(([h, items]) => (
            <div key={h}>
              <div className={s.navH}>{lang === 'fr' ? h : { COMMANDES: 'ORDERS', ARGENT: 'MONEY', RÉSEAU: 'NETWORK', PILOTAGE: 'INSIGHTS' }[h]}</div>
              {items.map(([icon, fr, en, id]) => (
                <span key={id} className={`${s.nav} ${id === active ? s.act : ''}`}>
                  <HugeiconsIcon icon={icon} strokeWidth={1.5} />
                  {lang === 'fr' ? fr : en}
                  {id === 'pipeline' && badge ? <span className={`${s.cnt} ${s.red}`}>{badge}</span> : null}
                </span>
              ))}
            </div>
          ))}
        </aside>
        <div className={s.main}>
          <div className={s.mtop} aria-hidden="true">
            <span className={s.agLogo} style={{ width: 26, height: 26 }}>KL</span>
            <b style={{ flex: 1 }}>Koeda Livraison</b>
            <span className={s.sub}>{title}</span>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

export { s };
