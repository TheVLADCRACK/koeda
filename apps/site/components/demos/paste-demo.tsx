'use client';

import { parseWhatsApp } from '@koeda/core';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AppFrame, fcfa, s } from './shared';

// Démo collage WhatsApp : le vrai analyseur de l'app (@koeda/core) lit le message, comme dans Koeda.
const SAMPLES = [
  `Nombre de commande : 1
Produit : Powerbank
Montant total : 13 900 FCFA
Heure de livraison :
Lieu de livraison : jouvence
Téléphone : +237 6 58 56 06 86`,
  `Produit : Robe wax taille M
Montant : 12. 9 00 FCFA
Lieu : Akwa, derrière la pharmacie du Port
Tel : 699 12 34 56
Heure : 15h`,
];

export default function PasteDemo({ lang }: { lang: 'fr' | 'en' }) {
  const t = lang === 'fr';
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  const [sample, setSample] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);

  const type = (i: number) => {
    clearInterval(timer.current);
    const full = SAMPLES[i]!;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return setText(full);
    setTyping(true);
    let n = 0;
    timer.current = setInterval(() => {
      n += 4;
      setText(full.slice(0, n));
      if (n >= full.length) {
        clearInterval(timer.current);
        setTyping(false);
      }
    }, 24);
  };
  useEffect(() => () => clearInterval(timer.current), []);

  const order = useMemo(() => (text.trim() ? parseWhatsApp(text, { country: 'CM', decimals: 0 })[0] : undefined), [text]);
  const state = (st?: string) => (st === 'ok' ? s.ok : st === 'uncertain' ? s.unc : s.miss);
  const mark = (st?: string) => (st === 'ok' ? '✓' : st === 'uncertain' ? (t ? 'à vérifier' : 'check') : '—');
  const fields: [string, string, string | undefined][] = order
    ? [
        [t ? 'Produit' : 'Product', `${order.quantity.value} × ${order.product.value || '—'}`, order.product.state],
        [t ? 'À collecter' : 'To collect', order.amount.value != null ? fcfa(order.amount.value, lang) : '—', order.amount.state],
        [t ? 'Lieu' : 'Place', order.place.value || '—', order.place.state],
        [t ? 'Téléphone' : 'Phone', order.phone.value || '—', order.phone.state],
        [t ? 'Heure' : 'Time', order.hour.value != null ? `${order.hour.value} h` : t ? 'Dès que possible' : 'ASAP', order.hour.state],
      ]
    : [];

  return (
    <AppFrame active="pipeline" lang={lang} title={t ? 'Nouvelle commande' : 'New order'}>
      <div className={s.pgh}>
        <div>
          <div className={s.crumb}>{t ? 'Commandes / Nouvelle commande' : 'Orders / New order'}</div>
          <div className={s.h1}>{t ? 'Coller le message WhatsApp' : 'Paste the WhatsApp message'}</div>
        </div>
      </div>
      <div className={s.paste}>
        <div className={s.wa}>
          <div className={s.bubble}>
            <div className={s.bubbleH}>Bella Mode</div>
            {SAMPLES[sample]}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className={`${s.btn} ${s.btnP}`} onClick={() => type(sample)} disabled={typing}>
              {t ? 'Copier-coller ce message' : 'Copy-paste this message'}
            </button>
            <button type="button" className={`${s.btn} ${s.btnS}`} onClick={() => { const n = (sample + 1) % SAMPLES.length; setSample(n); setText(''); }}>
              {t ? 'Autre exemple' : 'Another example'}
            </button>
          </div>
        </div>
        <div style={{ display: 'grid', gap: 10, alignContent: 'start' }}>
          <label className={s.fldL} htmlFor="demo-paste">{t ? 'Message collé (modifiable)' : 'Pasted message (editable)'}</label>
          <textarea id="demo-paste" className={`${s.ta} ${typing ? s.caret : ''}`} value={text} onChange={(e) => setText(e.target.value.slice(0, 600))} placeholder={t ? 'Collez ici un bon de commande WhatsApp…' : 'Paste a WhatsApp order here…'} />
          <div className={s.fields} aria-live="polite">
            {fields.map(([l, v, st], i) => (
              <div key={l} className={`${s.fld} ${s.fillIn}`} style={{ animationDelay: `${i * 60}ms` }}>
                <span className={s.fldL}>{l}</span>
                <span className={s.fldV}>{v}</span>
                <span className={`${s.tm} ${state(st)}`}>{mark(st)}</span>
              </div>
            ))}
            {order && (
              <button type="button" className={`${s.btn} ${s.btnP}`} style={{ justifySelf: 'start', height: 36 }}>
                {t ? 'Créer et lancer' : 'Create and send'}
              </button>
            )}
          </div>
        </div>
      </div>
    </AppFrame>
  );
}
