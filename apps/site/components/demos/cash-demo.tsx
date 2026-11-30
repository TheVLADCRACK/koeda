'use client';

import { useState } from 'react';
import { AppFrame, fcfa, s } from './shared';

// Démo caisse du soir : ce que chaque livreur a encaissé, remis, et ce qui reste chez lui.
type Row = { name: string; jobs: number; collected: number; handed: number };
const INIT: Row[] = [
  { name: 'Paul Ndzana', jobs: 14, collected: 186500, handed: 120000 },
  { name: 'Aïcha Bello', jobs: 11, collected: 142000, handed: 142000 },
  { name: 'Serge Fotso', jobs: 9, collected: 98500, handed: 50000 },
];

export default function CashDemo({ lang }: { lang: 'fr' | 'en' }) {
  const t = lang === 'fr';
  const [rows, setRows] = useState(INIT);
  const [flash, setFlash] = useState<string | null>(null);
  const settle = (name: string) => {
    setRows((l) => l.map((r) => (r.name === name ? { ...r, handed: r.collected } : r)));
    setFlash(name);
    setTimeout(() => setFlash(null), 1400);
  };
  const total = rows.reduce((a, r) => a + r.collected, 0);
  const left = rows.reduce((a, r) => a + r.collected - r.handed, 0);
  const action = (r: Row) =>
    r.collected > r.handed ? (
      <button type="button" className={`${s.btn} ${s.btnP}`} style={{ height: 30 }} onClick={() => settle(r.name)}>
        {t ? 'Enregistrer le versement' : 'Record handover'}
      </button>
    ) : (
      <span className={`${s.chip} ${s['s-done']}`}>{flash === r.name ? (t ? 'Reçu prêt' : 'Receipt ready') : t ? 'Soldé' : 'Settled'}</span>
    );

  return (
    <AppFrame active="cash" lang={lang} title={t ? 'Caisse du jour' : 'Today’s cash'}>
      <div className={s.pgh}>
        <div>
          <div className={s.crumb}>{t ? 'Argent / Caisse' : 'Money / Cash desk'}</div>
          <div className={s.h1}>{t ? 'Caisse du jour' : 'Today’s cash desk'}</div>
        </div>
      </div>
      <div className={s.kpis} style={{ gridTemplateColumns: 'repeat(2, minmax(0,1fr))' }}>
        <div className={s.kpi}><div className={s.kpiL}>{t ? 'Encaissé par les livreurs' : 'Collected by riders'}</div><div className={s.kpiV}>{fcfa(total, lang)}</div></div>
        <div className={s.kpi}><div className={s.kpiL}>{t ? 'Reste chez les livreurs' : 'Still held by riders'}</div><div className={s.kpiV} style={{ color: left ? 'var(--orange-text)' : 'var(--success-text)' }}>{fcfa(left, lang)}</div></div>
      </div>
      <div className={s.card} style={{ overflowX: 'auto' }}>
        <table className={`${s.tbl} ${s.hideSm}`}>
          <thead>
            <tr><th>{t ? 'Livreur' : 'Rider'}</th><th className={s.r}>{t ? 'Courses' : 'Jobs'}</th><th className={s.r}>{t ? 'Encaissé' : 'Collected'}</th><th className={s.r}>{t ? 'Remis' : 'Handed over'}</th><th className={s.r}>{t ? 'Reste' : 'Left'}</th><th /></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name}>
                <td style={{ fontWeight: 600 }}>{r.name}</td>
                <td className={s.r}>{r.jobs}</td>
                <td className={s.r}>{fcfa(r.collected, lang)}</td>
                <td className={s.r}>{fcfa(r.handed, lang)}</td>
                <td className={s.r} style={{ fontWeight: 650, color: r.collected - r.handed ? 'var(--orange-text)' : 'var(--success-text)' }}>{fcfa(r.collected - r.handed, lang)}</td>
                <td className={s.r}>{action(r)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className={`${s.cashCards} ${s.showSm}`} style={{ padding: 8 }}>
          {rows.map((r) => (
            <div key={r.name} className={s.cashCard}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <b>{r.name}</b>
                <span className={s.rowM}>{r.jobs} {t ? 'courses' : 'jobs'}</span>
              </div>
              <div className={s.bar}><i style={{ transform: `scaleX(${r.handed / r.collected})` }} /></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span className={s.rowM}>{t ? 'Reste' : 'Left'} <b style={{ color: 'var(--text)' }}>{fcfa(r.collected - r.handed, lang)}</b></span>
                {action(r)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppFrame>
  );
}
