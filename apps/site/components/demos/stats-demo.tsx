'use client';

import { useState } from 'react';
import { AppFrame, fcfa, s } from './shared';

// Démo statistiques : la courbe des encaissements se dessine, les barres de livraisons poussent.
const SERIES = {
  7: { cash: [312, 298, 355, 341, 402, 388, 427], del: [41, 38, 47, 44, 52, 49, 55] },
  30: { cash: Array.from({ length: 30 }, (_, i) => 240 + Math.round(90 * Math.sin(i / 3.2) + i * 5)), del: Array.from({ length: 30 }, (_, i) => 32 + Math.round(10 * Math.sin(i / 2.7) + i * 0.7)) },
};

export default function StatsDemo({ lang }: { lang: 'fr' | 'en' }) {
  const t = lang === 'fr';
  const [range, setRange] = useState<7 | 30>(7);
  const { cash, del } = SERIES[range];
  const W = 600, H = 170, P = 8;
  const max = Math.max(...cash) * 1.1;
  const x = (i: number) => P + (i * (W - 2 * P)) / (cash.length - 1);
  const y = (v: number) => H - P - (v / max) * (H - 2 * P);
  const path = cash.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const area = `${path} L${x(cash.length - 1)} ${H} L${x(0)} ${H} Z`;
  const bw = (W - 2 * P) / del.length;
  const dmax = Math.max(...del);
  const sum = cash.reduce((a, b) => a + b, 0) * 1000;
  const days = t ? ['L', 'M', 'M', 'J', 'V', 'S', 'D'] : ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

  return (
    <AppFrame active="stats" lang={lang} title={t ? 'Statistiques' : 'Statistics'}>
      <div className={s.pgh}>
        <div>
          <div className={s.crumb}>{t ? 'Pilotage / Statistiques' : 'Insights / Statistics'}</div>
          <div className={s.h1}>{t ? 'Statistiques' : 'Statistics'}</div>
        </div>
        <div className={s.seg} role="group" aria-label={t ? 'Période' : 'Period'}>
          {([7, 30] as const).map((r) => (
            <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)}>{r} {t ? 'jours' : 'days'}</button>
          ))}
        </div>
      </div>
      <div className={s.kpis}>
        <div className={s.kpi}><div className={s.kpiL}>{t ? 'Encaissé' : 'Collected'}</div><div className={s.kpiV}>{fcfa(sum, lang)}</div><div className={s.kpiD}>▲ 8 %</div></div>
        <div className={s.kpi}><div className={s.kpiL}>{t ? 'Livraisons' : 'Deliveries'}</div><div className={s.kpiV}>{del.reduce((a, b) => a + b, 0)}</div><div className={s.kpiD}>▲ 5 %</div></div>
        <div className={s.kpi}><div className={s.kpiL}>{t ? 'Taux de livraison' : 'Delivery rate'}</div><div className={s.kpiV}>92 %</div></div>
        <div className={s.kpi}><div className={s.kpiL}>{t ? 'Marge du jour' : 'Daily margin'}</div><div className={s.kpiV}>{fcfa(61500, lang)}</div></div>
      </div>
      <div className={s.chartBox} key={range}>
        <div className={s.chartH}>
          <b>{t ? 'Encaissements et livraisons' : 'Collections and deliveries'}</b>
          <div className={s.legend}><span><i style={{ background: 'var(--accent)' }} />{t ? 'Encaissé' : 'Collected'}</span><span><i style={{ background: 'var(--border-strong)' }} />{t ? 'Livraisons' : 'Deliveries'}</span></div>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="auto" role="img" aria-label={t ? 'Graphique des encaissements' : 'Collections chart'} style={{ display: 'block' }}>
          <defs>
            <linearGradient id="kArea" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#2b44d9" stopOpacity=".18" /><stop offset="1" stopColor="#2b44d9" stopOpacity="0" /></linearGradient>
          </defs>
          {[0.25, 0.5, 0.75].map((g) => <line key={g} x1="0" x2={W} y1={H * g} y2={H * g} stroke="var(--border)" strokeDasharray="3 4" />)}
          {del.map((v, i) => (
            <rect key={i} className={`${s.barS} ${i === del.length - 1 ? s.hi : ''}`} style={{ animationDelay: `${i * (range === 7 ? 60 : 15)}ms`, opacity: i === del.length - 1 ? 0.35 : 0.6 }} x={P + i * bw + bw * 0.2} width={bw * 0.6} y={H - P - (v / dmax) * (H * 0.55)} height={(v / dmax) * (H * 0.55)} rx="3" />
          ))}
          <path className={s.area} d={area} />
          <path className={s.line} d={path} />
        </svg>
        {range === 7 && <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 8px 0' }} className={s.rowM}>{days.map((d, i) => <span key={i}>{d}</span>)}</div>}
      </div>
    </AppFrame>
  );
}
