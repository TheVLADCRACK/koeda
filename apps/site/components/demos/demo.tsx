'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import s from './demo.module.css';

// Chargeur des démos : un aperçu statique léger, puis le code de la démo (import dynamique) quand elle approche de l'écran.
// Rien n'est chargé tant que la section n'est pas proche : la page d'accueil garde un JavaScript initial minimal.
const Placeholder = () => (
  <div className={s.frame} aria-hidden="true" style={{ minHeight: 420 }}>
    <div className={s.chrome}><i /><i /><i /></div>
    <div className={s.ph}>
      <div className={s.phLine} style={{ width: '40%', height: 18 }} />
      <div className={s.phLine} style={{ width: '70%' }} />
      <div className={s.phLine} style={{ width: '90%', height: 60 }} />
      <div className={s.phLine} style={{ width: '85%', height: 60 }} />
      <div className={s.phLine} style={{ width: '60%', height: 60 }} />
    </div>
  </div>
);

// Écrans montrés tels quels : vraies captures des maquettes (tableau de bord A-12, pipeline A-13, app livreur D-03).
const SHOTS = {
  hero: { src: '/img/tableau-de-bord.webp', w: 1600, h: 1177, fr: 'Tableau de bord Koeda : commandes du jour, argent encaissé, revenus et livreurs', en: 'Koeda dashboard: today’s orders, cash collected, revenue and riders' },
  pipeline: { src: '/img/pipeline.webp', w: 1600, h: 1177, fr: 'Pipeline Koeda : commandes en attente, en cours et terminées', en: 'Koeda pipeline: pending, in progress and completed orders' },
  driver: { src: '/img/app-livreur.webp', w: 640, h: 1351, fr: "Application livreur Koeda : argent à remettre, livraisons du jour et prochaine course", en: 'Koeda rider app: cash to hand in, today’s deliveries and next job' },
};
type ShotName = keyof typeof SHOTS;

function Shot({ name, lang, eager }: { name: ShotName; lang: 'fr' | 'en'; eager: boolean }) {
  const x = SHOTS[name];
  const img = <img src={x.src} width={x.w} height={x.h} alt={x[lang]} loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : 'auto'} decoding="async" />;
  if (name === 'driver') return <div className="shot">{img}</div>;
  return (
    <div className={`${s.frame} shot-desk`}>
      <div className={s.chrome}><i /><i /><i /><span className={s.url}>app.koeda.nerix.site</span></div>
      {img}
    </div>
  );
}

const DEMOS = {
  paste: dynamic(() => import('./paste-demo'), { ssr: false, loading: () => <Placeholder /> }),
  cash: dynamic(() => import('./cash-demo'), { ssr: false, loading: () => <Placeholder /> }),
  stats: dynamic(() => import('./stats-demo'), { ssr: false, loading: () => <Placeholder /> }),
};
export type DemoName = keyof typeof DEMOS | ShotName;

export function Demo({ name, lang, eager = false }: { name: DemoName; lang: 'fr' | 'en'; eager?: boolean }) {
  if (name in SHOTS) return <Shot name={name as ShotName} lang={lang} eager={eager} />;
  return <LiveDemo name={name as keyof typeof DEMOS} lang={lang} eager={eager} />;
}

function LiveDemo({ name, lang, eager }: { name: keyof typeof DEMOS; lang: 'fr' | 'en'; eager: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (eager) {
      const id = 'requestIdleCallback' in window ? requestIdleCallback(() => setOn(true), { timeout: 1200 }) : setTimeout(() => setOn(true), 300);
      return () => ('cancelIdleCallback' in window ? cancelIdleCallback(id as number) : clearTimeout(id as ReturnType<typeof setTimeout>));
    }
    const io = new IntersectionObserver((es) => es[0]?.isIntersecting && (setOn(true), io.disconnect()), { rootMargin: '400px 0px' });
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, [eager]);
  const C = DEMOS[name];
  return <div ref={ref} className="demo-slot">{on ? <C lang={lang} /> : <Placeholder />}</div>;
}
