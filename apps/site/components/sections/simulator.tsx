'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { Dict } from '@/content';
import { APP_URL } from '@/lib/site';
import { DEFAULT_ASSUMPTIONS, DEFAULT_INPUT, simulate, type SimAssumptions, type SimInput } from '@/lib/simulator';

const fmt = (n: number, lang: string) => `${new Intl.NumberFormat(lang === 'fr' ? 'fr-FR' : 'en-US').format(n).replace(/ | /g, ' ')} F`;

/** Simulateur de pertes. Compact (accueil, articles) ou complet (/simulateur) avec les hypothèses modifiables. */
export function Simulator({ t, lang, compact = false, placement }: { t: Dict['simulator']; lang: 'fr' | 'en'; compact?: boolean; placement: string }) {
  const [input, setInput] = useState<SimInput>(DEFAULT_INPUT);
  const [hyp, setHyp] = useState<SimAssumptions>(DEFAULT_ASSUMPTIONS);
  const [showHyp, setShowHyp] = useState(!compact);
  const r = useMemo(() => simulate(input, hyp), [input, hyp]);
  const tracked = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Une simulation « terminée » = le visiteur a modifié une valeur puis s'est arrêté 2 s (comptée une fois).
  const touch = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (tracked.current) return;
      tracked.current = true;
      window.koedaTrack?.('simulation', placement);
    }, 2000);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  const num = <K extends keyof SimInput>(k: K, label: string, step = 1) => (
    <div className="field">
      <label htmlFor={`sim-${placement}-${k}`}>{label}</label>
      <input id={`sim-${placement}-${k}`} className="input num" type="number" inputMode="numeric" min={0} step={step} value={input[k]}
        onChange={(e) => (setInput((v) => ({ ...v, [k]: Number(e.target.value) })), touch())} />
    </div>
  );
  const hypNum = <K extends keyof SimAssumptions>(k: K, label: string) => (
    <div className="field">
      <label htmlFor={`hyp-${placement}-${k}`}>{label}</label>
      <input id={`hyp-${placement}-${k}`} className="input num" type="number" inputMode="numeric" min={0} value={hyp[k]}
        onChange={(e) => (setHyp((v) => ({ ...v, [k]: Number(e.target.value) })), touch())} />
    </div>
  );

  return (
    <div className={`sim ${compact ? 'sim-compact' : ''}`}>
      <div className="sim-in card card-pad">
        <div className="sim-fields">
          {num('deliveriesPerDay', t.inputs.deliveries)}
          {num('avgAmount', t.inputs.amount, 500)}
          {!compact && num('drivers', t.inputs.drivers)}
          {num('minutesPerEvening', t.inputs.minutes, 5)}
          {num('gapPercent', t.inputs.gap, 0.5)}
        </div>
        <button type="button" className="sim-more" aria-expanded={showHyp} onClick={() => setShowHyp((v) => !v)}>
          {t.assumptions}
        </button>
        {showHyp && (
          <div className="sim-fields sim-hyp">
            {hypNum('workDays', t.hDays)}
            {hypNum('hourValue', t.hHour)}
            {hypNum('explainablePercent', t.hRecover)}
          </div>
        )}
      </div>
      <div className="sim-out" aria-live="polite">
        <p className="sim-k">{t.results}</p>
        <dl>
          <div><dt>{t.collected}</dt><dd className="num">{fmt(r.collected, lang)}</dd></div>
          <div><dt>{t.gapCost}</dt><dd className="num">{fmt(r.gapCost, lang)}</dd></div>
          <div><dt>{t.timeCost}</dt><dd className="num">{fmt(r.timeCost, lang)} <small>({t.timeHours.replace('{h}', String(r.hours))})</small></dd></div>
        </dl>
        <div className="sim-total">
          <span>{t.total}</span>
          <b className="num">{fmt(r.total, lang)}</b>
        </div>
        <p className="sim-tracked"><b>{t.tracked}.</b> {t.trackedBody}</p>
        <a href={`${APP_URL}/signup?lang=${lang}`} className="btn btn-light btn-block" data-signup={placement}>{t.cta}</a>
        <p className="sim-disc">{t.disclaimer}</p>
      </div>
    </div>
  );
}
