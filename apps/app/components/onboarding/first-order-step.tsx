'use client';
import { displayPhone, formatMoney, parseWhatsApp } from '@koeda/core';
import { Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useId, useMemo, useRef, useState } from 'react';
import type { OrderFormData } from '@/lib/order-form-data';
import { Banner } from '../form/fields';
import { api } from '../team/api';
import { OnboardingBack } from './back';
import { postJson } from './post';

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/**
 * A-10 : étape facultative. L'exemple collé est analysé dans le navigateur : champ reconnu (coche verte),
 * à vérifier (fond ambre), à saisir (pointillé). La commande arrive « En attente › À affecter ».
 */
export function FirstOrderStep({ data, example }: { data: OrderFormData; example: string }) {
  const t = useTranslations('onboarding');
  const tf = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const id = useId();
  const [paste, setPaste] = useState(example);
  const parsed = useMemo(() => parseWhatsApp(paste, { country: data.country, decimals: data.decimals, partners: data.partners.map((p) => p.name) })[0], [paste, data]);
  const guess = data.partners.find((p) => p.name === parsed?.partner) ?? data.partners[0];
  const [partnerId, setPartnerId] = useState(guess?.id ?? '');
  const [fee, setFee] = useState(() => {
    const z = parsed && data.zonePlaces.find((x) => x.normalized === fold(parsed.place.value));
    return z ? String(z.fee / 10 ** data.decimals) : '';
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(crypto.randomUUID());
  const money = (n: number) => formatMoney(n, data.currency, data.decimals, locale);
  const partner = data.partners.find((p) => p.id === partnerId);

  async function skip() {
    if (busy) return;
    setBusy(true);
    const err = await postJson('/api/onboarding/first-order-done', {});
    if (!err) return router.replace('/onboarding/notifications');
    setError(tf('errors.generic'));
    setBusy(false);
  }

  async function create() {
    if (busy || !parsed) return;
    if (!partner) return setError(t('firstOrderNoPartner'));
    if (!fee.trim()) return setError(t('firstOrderFeeMissing'));
    setBusy(true);
    setError(null);
    const product = partner.catalogue.find((c) => fold(c.label).includes(fold(parsed.product.value)));
    const r = await api('/api/orders', 'POST', {
      partnerId: partner.id,
      type: 'delivery',
      items: [{ label: product?.label ?? parsed.product.value, quantity: parsed.quantity.value, productId: product?.id ?? null }],
      amountToCollect: parsed.amount.value === null ? '' : String(parsed.amount.value / 10 ** data.decimals),
      fee,
      deliveryHour: parsed.hour.value,
      place: parsed.place.value,
      customerPhone: parsed.phone.value,
      clientRequestId: requestId.current,
      driverId: null,
      launch: false,
      origin: 'paste',
      confirmDuplicate: true,
    });
    if (!r.ok) {
      setBusy(false);
      return setError(r.code === 'invalid_body' ? t('firstOrderCheck') : tf('errors.generic'));
    }
    await skip();
  }

  const tile = (label: string, state: 'ok' | 'uncertain' | 'missing', value: React.ReactNode) => (
    <div className={`pf ${state === 'ok' ? 'ok' : state === 'uncertain' ? 'warn' : 'miss'}`}>
      <div className="cap">
        {label}
        <span>{state === 'ok' ? <HugeiconsIcon icon={Tick02Icon} className="ico" style={{ width: 14, height: 14 }} /> : state === 'uncertain' ? t('toCheck') : t('toFill')}</span>
      </div>
      {value}
    </div>
  );

  return (
    <>
      <h1>{t('firstOrderTitle')}</h1>
      <p className="sub">{t('firstOrderSubtitle')}</p>
      <div className="ob-body">
        {error && <Banner tone="err">{error}</Banner>}
        <textarea id={`${id}-paste`} aria-label={t('firstOrderTitle')} className="paste" value={paste} onChange={(e) => setPaste(e.target.value)} />
        {parsed && (
          <div className="parsed">
            {tile(t('pfProduct'), parsed.product.state, <b>{parsed.product.value ? `${parsed.product.value} × ${parsed.quantity.value}` : '—'}</b>)}
            {tile(t('pfAmount'), parsed.amount.state, <b className="num">{parsed.amount.value === null ? '—' : money(parsed.amount.value)}</b>)}
            {tile(t('pfPlace'), parsed.place.state, <b>{parsed.place.value || '—'}</b>)}
            {tile(t('pfPhone'), parsed.phone.state, <b className="num">{parsed.phone.state === 'ok' ? displayPhone(parsed.phone.value) : parsed.phone.value || '—'}</b>)}
            {tile(
              t('pfPartner'),
              parsed.partner ? 'ok' : partner ? 'uncertain' : 'missing',
              data.partners.length ? (
                <select className="pf-in" aria-label={t('pfPartner')} value={partnerId} onChange={(e) => setPartnerId(e.target.value)}>
                  {data.partners.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              ) : (
                <b className="muted">—</b>
              ),
            )}
            {tile(
              t('pfFee'),
              fee ? 'ok' : 'missing',
              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <input className="pf-in num" inputMode="decimal" aria-label={t('pfFee')} placeholder="—" value={fee} onChange={(e) => setFee(e.target.value.replace(/[^\d\s.,]/g, ''))} />
                <span className="muted">{data.currency === 'XAF' || data.currency === 'XOF' ? 'F' : data.currency}</span>
              </span>,
            )}
          </div>
        )}
      </div>
      <div className="ob-foot">
        <OnboardingBack href="/onboarding/partners" />
        <button type="button" className="btn btn-ghost later" disabled={busy} onClick={skip}>{t('later')}</button>
        <button type="button" className="btn btn-primary next" disabled={busy || !parsed} aria-busy={busy} onClick={create}>{t('createOrder')}</button>
      </div>
    </>
  );
}
