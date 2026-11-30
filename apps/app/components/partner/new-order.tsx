'use client';
import { ArrowDown01Icon, MinusSignIcon, PlusSignIcon, SentIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { formatMoney, parseAmount } from '@koeda/core';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useRef, useState } from 'react';
import { currencyLabel, PhoneField } from '../form/country';
import { Banner } from '../form/fields';
import { api } from '../team/api';

type Product = { id: string; name: string; variant: string | null; available: number; defaultPrice: number | null };
type Props = { agency: string; currency: string; decimals: number; country: string; hours: number[]; products: Product[] | null; closed: boolean };

/** Heure proposée en premier (« Avant … h ») : la première heure de livraison à plus de 2 h d'ici. */
const soonHour = (hours: number[]) => hours.find((h) => h >= new Date().getHours() + 2) ?? null;

/** Nouvelle commande (P-04) : mêmes champs que le bon WhatsApp ; arrive « À affecter » chez l'agence, avec un son. */
export function PartnerNewOrder({ agency, currency, decimals, country, hours, products, closed }: Props) {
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
  const [soon] = useState(() => soonHour(hours));
  const evening = hours.at(-1) ?? null; // « Ce soir » : dernière heure de livraison de l'agence
  const [other, setOther] = useState(false);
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
      <div className="lgrid">
        <div className="sec">
          {error && <Banner tone="err">{error.text}</Banner>}
          <div className="field">
            <label htmlFor={`${id}-p`}>{t('product')}</label>
            {products ? (
              <div className="input">
                <select id={`${id}-p`} value={productId} onChange={(e) => setProductId(e.target.value)} style={{ appearance: 'none' }}>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>{[p.name, p.variant].filter(Boolean).join(' · ')}</option>
                  ))}
                </select>
                <span className="suf" style={{ pointerEvents: 'none' }}>
                  {product && <span className="muted" style={{ fontSize: 12, marginRight: 6 }}>{t('atDepot', { n: product.available })}</span>}
                  <HugeiconsIcon icon={ArrowDown01Icon} className="ico ic-in" />
                </span>
              </div>
            ) : (
              <div className="input"><input id={`${id}-p`} maxLength={120} value={label} onChange={(e) => setLabel(e.target.value)} /></div>
            )}
          </div>
          <div className="lgrid" style={{ gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)' }}>
            <div className="field">
              <span className="lbl" id={`${id}-q`}>{t('quantity')}</span>
              <div className="qty num" style={{ width: '100%', maxWidth: 150 }} role="group" aria-labelledby={`${id}-q`}>
                <button type="button" aria-label="−1" disabled={quantity <= 1} onClick={() => setQuantity(Math.max(1, quantity - 1))}><HugeiconsIcon icon={MinusSignIcon} className="ico" /></button>
                <span aria-live="polite">{quantity}</span>
                <button type="button" aria-label="+1" disabled={quantity >= 999} onClick={() => setQuantity(Math.min(999, quantity + 1))}><HugeiconsIcon icon={PlusSignIcon} className="ico" /></button>
              </div>
            </div>
            <div className="field">
              <label htmlFor={`${id}-a`}>{t('amount')}</label>
              <div className="input num">
                <input id={`${id}-a`} className="num" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d\s.,]/g, ''))} aria-invalid={error?.field === 'amountToCollect'} />
                <span className="suf">{currencyLabel(currency, locale)}</span>
              </div>
            </div>
          </div>
          <PhoneField label={t('phone')} country={country} value={phone} onChange={setPhone} autoComplete="off" error={error?.field === 'customerPhone' ? error.text : undefined} />
          <div className="field">
            <label htmlFor={`${id}-l`}>{t('place')}</label>
            <div className="input"><input id={`${id}-l`} maxLength={160} value={place} onChange={(e) => setPlace(e.target.value)} /></div>
          </div>
          <div className="field">
            <span className="lbl">{t('hourLabel')} <span className="muted">{t('optional')}</span></span>
            <div className="reasons" role="radiogroup" aria-label={t('hourLabel')} style={{ margin: 0 }}>
              <button type="button" role="radio" aria-checked={hour === null && !other} className={hour === null && !other ? 'on3' : undefined} onClick={() => (setHour(null), setOther(false))}>{t('asap')}</button>
              {soon !== null && soon !== evening && <button type="button" role="radio" aria-checked={hour === soon && !other} className={hour === soon && !other ? 'on3' : undefined} onClick={() => (setHour(soon), setOther(false))}>{t('before', { h: soon })}</button>}
              {evening !== null && <button type="button" role="radio" aria-checked={hour === evening && !other} className={hour === evening && !other ? 'on3' : undefined} onClick={() => (setHour(evening), setOther(false))}>{t('evening')}</button>}
              {hours.length > 0 && <button type="button" role="radio" aria-checked={other} className={other ? 'on3' : undefined} onClick={() => setOther(true)}>{t('other')}</button>}
            </div>
            {other && (
              <div className="input" style={{ marginTop: 8 }}>
                <select aria-label={t('hourLabel')} value={hour ?? ''} onChange={(e) => setHour(e.target.value === '' ? null : Number(e.target.value))}>
                  <option value="">{t('asap')}</option>
                  {hours.map((h) => (
                    <option key={h} value={h}>{t('before', { h })}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor={`${id}-n`}>{t('noteLabel')} <span className="muted">{t('optional')}</span></label>
            <textarea id={`${id}-n`} className="ta" style={{ minHeight: 56 }} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>
        <div>
          <div className="sec">
            <h3>{t('summary')}</h3>
            <dl className="kv">
              <dt>{t('product')}</dt>
              <dd>{name ? `${name} × ${quantity}` : '—'}</dd>
              <dt>{t('toCollect')}</dt>
              <dd className="num">{minor === null ? '—' : money(minor)}</dd>
              <dt>{t('delivery')}</dt>
              <dd>{place.trim() ? `${place.trim()}${hour === null ? '' : ` · ${t('before', { h: hour }).toLowerCase()}`}` : '—'}</dd>
              <dt>{t('agency')}</dt>
              <dd>{agency}</dd>
            </dl>
            <p className="muted" style={{ fontSize: 13, margin: '0 0 14px' }}>{t('feeNote')}</p>
            <button type="button" className="btn btn-primary btn-block" disabled={busy || !ready} onClick={send}><HugeiconsIcon icon={SentIcon} className="ico" />{t('send', { agency })}</button>
          </div>
        </div>
      </div>
    </>
  );
}
