'use client';
import {
  formatMoney,
  movementDeltas,
  normalizePlace,
  parseAmount,
  type MovementKind,
} from '@koeda/core';
import { CheckListIcon, PackageReceiveIcon, Search01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import type { StockProduct } from '@/lib/stock-data';
import { Dialog } from '../form/dialog';
import { Banner } from '../form/fields';
import { api } from '../team/api';
import { Crumb } from '../shell/crumb';

type Movement = {
  id: string;
  kind: string;
  depot: number;
  driver: number;
  product: string;
  variant: string | null;
  orderNumber: string | null;
  driverName: string | null;
  receipt: number | null;
  reason: string | null;
  at: string;
};
type Data = {
  partners: { id: string; name: string }[];
  partner: { id: string; name: string } | null;
  products: StockProduct[];
  movements: Movement[];
  timezone: string;
  currency: string;
  decimals: number;
};
type Rights = { receive: boolean; adjust: boolean };

/** Stock d'un partenaire (A-27) : quantités issues des seuls mouvements ; le nom du partenaire est toujours affiché. */
export function StockView({ data, rights }: { data: Data; rights: Rights }) {
  const t = useTranslations('stock');
  const locale = useLocale();
  const router = useRouter();
  const path = usePathname();
  const [q, setQ] = useState('');
  const [below, setBelow] = useState(false);
  const [editing, setEditing] = useState<StockProduct | null>(null);

  if (!data.partner) {
    return (
      <>
        <div className="pgh">
          <h1>{t('menu')}</h1>
        </div>
        <div className="card card-b" style={{ textAlign: 'center', padding: 32 }}>
          <b>{t('noPartner')}</b>
          <p className="muted">{t('noPartnerHelp')}</p>
        </div>
      </>
    );
  }
  const needle = normalizePlace(q);
  const shown = data.products.filter(
    (p) =>
      !p.archived &&
      (!needle || normalizePlace(`${p.name} ${p.variant ?? ''}`).includes(needle)) &&
      (!below || p.state !== 'ok'),
  );
  const when = (iso: string) =>
    new Intl.DateTimeFormat(locale, {
      dateStyle: 'short',
      timeStyle: 'short',
      timeZone: data.timezone,
    }).format(new Date(iso));
  const detail = (m: Movement) =>
    [m.orderNumber, m.receipt ? t('receiptNo', { n: m.receipt }) : null, m.driverName, m.reason]
      .filter(Boolean)
      .join(' · ');

  const tag = (kind: string) => (kind === 'receipt' || kind === 'customer_return' ? 'ok' : kind === 'returned' || kind === 'restitution' ? 'violet' : kind === 'loss' ? 'err' : kind === 'adjustment' || kind === 'count' ? 'warn' : '');
  return (
    <>
      <div className="pgh">
        <div>
          <Crumb path={['section', 'stock']} />
          <h1>{t('title', { partner: data.partner.name })}</h1>
          <p className="sub">{t('subtitle', { n: data.products.filter((p) => !p.archived).length })}</p>
        </div>
        <div className="acts">
          {rights.adjust && (
            <Link className="btn btn-secondary btn-sm" href="/stock/inventory">
              <HugeiconsIcon icon={CheckListIcon} className="ico" />
              {t('inventory')}
            </Link>
          )}
          {rights.receive && (
            <Link className="btn btn-primary btn-sm" href={`/stock/receipt?partner=${data.partner.id}`}>
              <HugeiconsIcon icon={PackageReceiveIcon} className="ico" />
              {t('receipt')}
            </Link>
          )}
        </div>
      </div>
      <div className="toolbar">
        <div className="input chip-sel on" style={{ width: 'auto' }}>
          <select aria-label={t('partner')} value={data.partner.id} onChange={(e) => router.replace(e.target.value ? `${path}?partner=${e.target.value}` : path)}>
            <option value="">{t('allPartners')}</option>
            {data.partners.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>
        <div className="input srch" style={{ width: 'auto' }}>
          <HugeiconsIcon icon={Search01Icon} className="ico muted" />
          <input type="search" aria-label={t('search')} placeholder={t('search')} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <button type="button" className={`chip${below ? ' on' : ''}`} aria-pressed={below} onClick={() => setBelow(!below)}>
          {t('belowOnly')}
        </button>
      </div>
      <div className="card" style={{ overflowX: 'auto', marginBottom: 16 }}>
        {shown.length ? (
          <table className="tbl num">
            <thead>
              <tr>
                <th>{t('cols.product')}</th>
                <th className="r">{t('cols.depot')}</th>
                <th className="r hm">{t('cols.drivers')}</th>
                <th className="r">{t('cols.available')}</th>
                <th className="r hm">{t('cols.threshold')}</th>
                <th className="hm">{t('cols.state')}</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((p) => (
                <tr
                  key={p.id}
                  tabIndex={rights.adjust ? 0 : undefined}
                  style={rights.adjust ? { cursor: 'pointer' } : undefined}
                  onClick={() => rights.adjust && setEditing(p)}
                  onKeyDown={(e) => rights.adjust && e.key === 'Enter' && setEditing(p)}
                >
                  <td>
                    <b>{p.name}</b>
                    <div className="muted" style={{ fontSize: 12 }}>{p.variant || '—'}</div>
                  </td>
                  <td className="r">{p.depot}</td>
                  <td className="r hm">{p.withDrivers}</td>
                  <td className="r">
                    <b style={{ color: p.state === 'below' ? 'var(--danger-text)' : p.state === 'at' ? 'var(--orange-text)' : undefined }}>{p.available}</b>
                  </td>
                  <td className="r hm">{p.alertThreshold}</td>
                  <td className="hm">
                    <span className={`st ${p.state === 'ok' ? 'ok' : p.state === 'at' ? 'warn' : 'err'}`}>{t(`states.${p.state}`)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="muted" style={{ padding: 16 }}>{t('noProduct')}</p>
        )}
      </div>
      <div className="sec">
        <h3>{t('movements')}</h3>
        <div className="sd">{t('movementsHelp')}</div>
        {data.movements.length === 0 && <p className="muted">—</p>}
        {data.movements.map((m) => (
          <div key={m.id} className="rowx">
            <span className={`pill2 ${tag(m.kind)}`}>{t(`kinds.${m.kind}` as never)}</span>
            <div className="grow">
              {isReversal(m) && <span className="pill2 warn" style={{ marginRight: 6 }}>{t('correction')}</span>}
              {m.product}{m.variant ? ` ${m.variant}` : ''} × {Math.abs(m.depot || m.driver)}
              {detail(m) && <span> · {detail(m)}</span>}
            </div>
            <span className="muted num" style={{ fontSize: 13, whiteSpace: 'nowrap' }}>{when(m.at)}</span>
          </div>
        ))}
      </div>
      {editing && <ProductDialog product={editing} data={data} onClose={() => setEditing(null)} />}
    </>
  );
}

/** Mouvement inverse (correction de statut) : signes opposés à ceux du mouvement normal. */
function isReversal(m: Movement) {
  const n = movementDeltas(m.kind as MovementKind, 1);
  return (
    m.kind !== 'adjustment' &&
    ((Math.sign(m.depot) === -Math.sign(n.depot) && n.depot !== 0) ||
      (Math.sign(m.driver) === -Math.sign(n.driver) && n.driver !== 0))
  );
}

/** Fiche produit : modifier nom, prix habituel, seuil ; restitution ou perte (mouvements avec motif). */
function ProductDialog({
  product,
  data,
  onClose,
}: {
  product: StockProduct;
  data: Data;
  onClose: () => void;
}) {
  const t = useTranslations('stock');
  const tf = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const id = useId();
  const major = (n: number | null) => (n === null ? '' : String(n / 10 ** data.decimals));
  const [name, setName] = useState(product.name);
  const [variant, setVariant] = useState(product.variant ?? '');
  const [price, setPrice] = useState(major(product.defaultPrice));
  const [threshold, setThreshold] = useState(String(product.alertThreshold));
  const [move, setMove] = useState<'restitution' | 'loss' | null>(null);
  const [qty, setQty] = useState('1');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function call(url: string, method: string, body: object) {
    setBusy(true);
    const r = await api(url, method, body);
    setBusy(false);
    if (r.ok) {
      router.refresh();
      return onClose();
    }
    setError(
      r.code === 'stock'
        ? t('tooMuch')
        : r.code === 'name_taken'
          ? tf('stock.chooseCatalogue')
          : r.code === 'forbidden'
            ? tf('team.errors.forbidden')
            : tf('errors.generic'),
    );
  }

  function save() {
    if (move) {
      const n = Number(qty);
      if (!Number.isInteger(n) || n < 1) return setError(t('quantity'));
      if (reason.trim().length < 3) return setError(t('reason'));
      return call('/api/stock/movements', 'POST', {
        productId: product.id,
        kind: move,
        quantity: n,
        reason: reason.trim(),
      });
    }
    if (!name.trim()) return setError(tf('fields.required'));
    if (price.trim() && parseAmount(price, data.decimals) === null)
      return setError(tf('fields.required'));
    return call(`/api/stock/products/${product.id}`, 'PATCH', {
      name: name.trim(),
      variant: variant.trim(),
      defaultPrice: price,
      alertThreshold: Math.max(0, Number(threshold) || 0),
    });
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={
        move
          ? t('movementTitle', { kind: t(move), name: product.name })
          : t('editTitle', { name: product.name })
      }
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            {t('cancel')}
          </button>
          <button
            type="button"
            className={move ? 'btn btn-danger' : 'btn btn-primary'}
            disabled={busy}
            aria-busy={busy}
            onClick={save}
          >
            {t('save')}
          </button>
        </>
      }
    >
      {error && <Banner tone="err">{error}</Banner>}
      {move ? (
        <>
          <div className="field">
            <label htmlFor={`${id}-q`}>{t('quantity')}</label>
            <div className="input" style={{ maxWidth: 140 }}>
              <input
                id={`${id}-q`}
                className="num"
                inputMode="numeric"
                value={qty}
                onChange={(e) => setQty(e.target.value.replace(/\D/g, ''))}
              />
            </div>
            <span className="help">{t('inDepot', { n: product.depot })}</span>
          </div>
          <div className="field">
            <label htmlFor={`${id}-r`}>{t('reason')}</label>
            <textarea
              id={`${id}-r`}
              className="ta"
              maxLength={200}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
        </>
      ) : (
        <>
          <div className="form2">
            <div className="field">
              <label htmlFor={`${id}-n`}>{t('name')}</label>
              <div className="input">
                <input
                  id={`${id}-n`}
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor={`${id}-v`}>{t('variant')}</label>
              <div className="input">
                <input
                  id={`${id}-v`}
                  maxLength={60}
                  value={variant}
                  onChange={(e) => setVariant(e.target.value)}
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor={`${id}-p`}>{t('price')}</label>
              <div className="input">
                <input
                  id={`${id}-p`}
                  className="num"
                  inputMode="decimal"
                  value={price}
                  onChange={(e) => setPrice(e.target.value.replace(/[^\d\s.,]/g, ''))}
                />
              </div>
              <span className="help">
                {product.defaultPrice !== null
                  ? formatMoney(product.defaultPrice, data.currency, data.decimals, locale)
                  : t('priceHelp')}
              </span>
            </div>
            <div className="field">
              <label htmlFor={`${id}-t`}>{t('threshold')}</label>
              <div className="input">
                <input
                  id={`${id}-t`}
                  className="num"
                  inputMode="numeric"
                  value={threshold}
                  onChange={(e) => setThreshold(e.target.value.replace(/\D/g, ''))}
                />
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setMove('restitution')}
            >
              {t('restitution')}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMove('loss')}>
              {t('loss')}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={busy}
              onClick={() =>
                call(`/api/stock/products/${product.id}`, 'PATCH', { archived: !product.archived })
              }
            >
              {product.archived ? t('unarchive') : t('archive')}
            </button>
          </div>
        </>
      )}
    </Dialog>
  );
}
