'use client';
import { formatMoney, parseAmount } from '@koeda/core';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useRef, useState } from 'react';
import { currencyLabel } from '../form/country';
import { Banner } from '../form/fields';
import { api } from '../team/api';

type Product = { id: string; name: string; variant: string | null; available: number; defaultPrice: number | null };
type Props = { agency: string; currency: string; decimals: number; country: string; hours: number[]; products: Product[] | null; closed: boolean };

/** Nouvelle commande (P-04) : mêmes champs que le bon WhatsApp ; arrive « À affecter » chez l'agence, avec un son. */
export function PartnerNewOrder({ agency, currency, decimals, hours, products, closed }: Props) {
  const t = useTranslations('partner.new');
  const tf = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const id = useId();
  const requestId = useRef(crypto.randomUUID());
  const [productId, setProductId] = useState(products?.[0]?.id ?? '');
  const [label, setLabel] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [amount, setAmount] = useState('');
  const [phone, setPhone] = useState('');
  const [place, setPlace] = useState('');
  const [hour, setHour] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ field?: string; text: string } | null>(null);
  const product = products?.find((p) => p.id === productId);
  const name = product ? [product.name, product.variant].filter(Boolean).join(' · ') : label.trim();
  const minor = parseAmount(amount, decimals);
  const money = (n: number) => formatMoney(n, currency, decimals, locale);

  async function send() {
    setBusy(true);
    setError(null);
    const r = await api<{ id: string; number: string; available?: number }>('/api/p/orders', 'POST', {
      items: [{ label: name, quantity, productId: product?.id ?? null }],
      amountToCollect: amount,
      customerPhone: phone,
      place,
      deliveryHour: hour,
      note,
      clientRequestId: requestId.current,
    });
    setBusy(false);
    if (r.ok) return router.push(`/p/orders/${r.data.id}?sent=1`);
    const field = r.field?.startsWith('items') ? 'items' : r.field;
    setError({
      field,
      text:
        r.code === 'stock' ? t('stockLow', { n: (r.data as { available?: number })?.available ?? 0, name }) : r.code === 'invalid_phone' ? tf('fields.phoneErrors.invalid') : r.code === 'agency_unavailable' ? t('unavailable') : field ? t('invalid') : tf('errors.generic'),
    });
  }

  const ready = !!name && quantity > 0 && minor !== null && phone.trim() && place.trim().length >= 2;
  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb"><Link className="link" href="/p">{tf('partner.orders.title')}</Link></div>
          <h1>{tf('partner.newOrder')}</h1>
          <p className="sub">{t('subtitle', { agency })}</p>
        </div>
      </div>
      {closed && <Banner tone="info">{t('closed')}</Banner>}
      <div className="money-grid left3">
        <section className="card card-b">
          {error && <Banner tone="err">{error.text}</Banner>}
          <div className="form2">
            <div className="field">
              <label htmlFor={`${id}-p`}>{t('product')}</label>
              {products ? (
                <div className="input">
                  <select id={`${id}-p`} value={productId} onChange={(e) => setProductId(e.target.value)}>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>{`${[p.name, p.variant].filter(Boolean).join(' · ')} — ${t('atDepot', { n: p.available })}`}</option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="input"><input id={`${id}-p`} maxLength={120} value={label} onChange={(e) => setLabel(e.target.value)} /></div>
              )}
            </div>
            <div className="field">
              <label htmlFor={`${id}-q`}>{t('quantity')}</label>
              <div className="input"><input id={`${id}-q`} className="num" type="number" min={1} max={999} value={quantity} onChange={(e) => setQuantity(Math.max(1, Math.min(999, Number(e.target.value) || 1)))} /></div>
            </div>
            <div className="field">
              <label htmlFor={`${id}-a`}>{t('amount')}</label>
              <div className="input">
                <input id={`${id}-a`} className="num" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d\s.,]/g, ''))} aria-invalid={error?.field === 'amountToCollect'} />
                <span className="suf">{currencyLabel(currency, locale)}</span>
              </div>
            </div>
            <div className="field">
              <label htmlFor={`${id}-t`}>{t('phone')}</label>
              <div className="input"><input id={`${id}-t`} className="num" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} aria-invalid={error?.field === 'customerPhone'} /></div>
            </div>
          </div>
          <div className="field">
            <label htmlFor={`${id}-l`}>{t('place')}</label>
            <div className="input"><input id={`${id}-l`} maxLength={160} value={place} onChange={(e) => setPlace(e.target.value)} /></div>
          </div>
          <div className="field">
            <span className="lbl">{t('hour')}</span>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <span className="seg2" role="radiogroup" aria-label={t('hour')}>
                <label>
                  <input type="radio" name={`${id}-h`} checked={hour === null} onChange={() => setHour(null)} />
                  {t('asap')}
                </label>
              </span>
              {hours.length > 0 && (
                <div className="input" style={{ width: 'auto' }}>
                  <select aria-label={t('hour')} value={hour ?? ''} onChange={(e) => setHour(e.target.value === '' ? null : Number(e.target.value))}>
                    <option value="">{t('other')}</option>
                    {hours.map((h) => (
                      <option key={h} value={h}>{t('before', { h })}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>
          <div className="field">
            <label htmlFor={`${id}-n`}>{t('note')}</label>
            <textarea id={`${id}-n`} className="ta" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </section>
        <section className="card card-b num">
          <b style={{ display: 'block', marginBottom: 8 }}>{t('summary')}</b>
          <div className="sumrow"><span className="muted">{t('product')}</span><b>{name ? `${name} × ${quantity}` : '—'}</b></div>
          <div className="sumrow"><span className="muted">{t('amount')}</span><b>{minor === null ? '—' : money(minor)}</b></div>
          <div className="sumrow"><span className="muted">{t('delivery')}</span><b>{place.trim() ? `${place.trim()}${hour === null ? '' : ` · ${t('before', { h: hour })}`}` : '—'}</b></div>
          <div className="sumrow"><span className="muted">{tf('partner.agency')}</span><b>{agency}</b></div>
          <p className="muted" style={{ fontSize: 12 }}>{t('feeNote')}</p>
          <button type="button" className="btn btn-primary btn-block" disabled={busy || !ready} onClick={send}>{t('send', { agency })}</button>
        </section>
      </div>
    </>
  );
}
