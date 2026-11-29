'use client';
import {
  checkPhone,
  formatMoney,
  matchPlace,
  nationalPhone,
  normalizePlace,
  parseAmount,
  parseWhatsApp,
  type FieldState,
  type ParsedOrder,
} from '@koeda/core';
import {
  Add01Icon,
  Cancel01Icon,
  ClipboardIcon,
  MinusSignIcon,
  PlusSignIcon,
  Tick02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import type { OrderDraft } from '@/lib/order-draft';
import type { OrderFormData } from '@/lib/order-form-data';
import { PhoneField, currencyLabel } from '../form/country';
import { Banner } from '../form/fields';
import { api } from '../team/api';
import { toast } from '../shell/live';

type Item = { label: string; quantity: number; productId?: string };
type Form = {
  partnerId: string;
  type: 'delivery' | 'shipment' | 'return';
  items: Item[];
  amount: string;
  fee: string;
  shipmentCost: string;
  hour: number | null;
  place: string;
  phone: string;
  driverId: string;
  note: string;
};
type Confirm = 'duplicate' | 'unusual' | 'flagged';
type Marks = Partial<Record<'product' | 'amount' | 'place' | 'phone' | 'hour', FieldState>>;

const blank = (partnerId = ''): Form => ({
  partnerId,
  type: 'delivery',
  items: [{ label: '', quantity: 1 }],
  amount: '',
  fee: '',
  shipmentCost: '',
  hour: null,
  place: '',
  phone: '',
  driverId: '',
  note: '',
});

/**
 * Fiche de commande (A-15). Le collage WhatsApp est analysé dans le navigateur ; chaque champ reconnu est coché,
 * un champ incertain est en ambre, un champ manquant en pointillé. Une erreur ne vide jamais la fiche.
 */
export function OrderForm({
  data,
  compact,
  initialPaste,
  initial,
  editId,
  onCreated,
  relaunchOf,
  header,
}: {
  data: OrderFormData;
  compact?: boolean;
  initialPaste?: string;
  initial?: OrderDraft; // Modifier, Dupliquer, Créer un retour
  editId?: string; // présent : la fiche enregistre une commande existante
  onCreated?: (number: string) => void;
  relaunchOf?: string; // duplication d'une commande reportée
  header?: { crumb: ReactNode; title: string; sub: string; close?: ReactNode }; // en-tête de page (A-15) : le type s'y place à droite
}) {
  const router = useRouter();
  const t = useTranslations('orders');
  const tf = useTranslations();
  const locale = useLocale();
  const id = useId();
  const [paste, setPaste] = useState('');
  const [queue, setQueue] = useState<ParsedOrder[]>([]);
  const started = useRef(false);
  const [index, setIndex] = useState(0);
  const [form, setForm] = useState<Form>(
    initial ? { ...initial, driverId: '' } : blank(data.partners[0]?.id ?? ''),
  );
  const [marks, setMarks] = useState<Marks>({});
  const [partnerHint, setPartnerHint] = useState<'message' | 'product' | null>(null);
  const [feeZone, setFeeZone] = useState<{ zone: string; place: string } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{
    tone: 'ok' | 'err' | 'warn';
    text: string;
    action?: Confirm;
  } | null>(null);
  // Confirmations données pour la fiche en cours (montant, doublon, client signalé) : elles se cumulent jusqu'à la création.
  const confirmed = useRef<Partial<Record<Confirm, boolean>>>({});
  const lastLaunch = useRef(false);
  const [saving, setSaving] = useState(false);
  const requestId = useRef(crypto.randomUUID());
  const partnerNames = useMemo(() => data.partners.map((p) => p.name), [data.partners]);
  const partner = data.partners.find((p) => p.id === form.partnerId);
  // Quantités déjà réservées par la commande modifiée (elles restent disponibles pour elle).
  const initialQty = useMemo(() => {
    const m = new Map<string, number>();
    if (editId)
      for (const it of initial?.items ?? [])
        if (it.productId) m.set(it.productId, (m.get(it.productId) ?? 0) + it.quantity);
    return m;
  }, [editId, initial]);
  const money = (minor: number) => formatMoney(minor, data.currency, data.decimals, locale);
  const symbol = currencyLabel(data.currency, locale);

  /** Frais pré-remplis par la zone du quartier (CDC § 8.1.1), sans écraser une saisie manuelle. */
  function withZoneFee(next: Form, previousZone: typeof feeZone): [Form, typeof feeZone] {
    const hit = matchPlace(next.place, data.zonePlaces);
    if (hit && (!next.fee || previousZone)) {
      // Même quartier écrit autrement (« biyem assi ») : on garde l'orthographe de la zone.
      const place = normalizePlace(next.place) === hit.normalized ? hit.place : next.place;
      return [
        { ...next, place, fee: String(hit.fee / 10 ** data.decimals) },
        { zone: hit.zone, place: hit.place },
      ];
    }
    return [next, hit ? previousZone : null];
  }

  function load(order: ParsedOrder | undefined, keepPartner: string) {
    if (!order) return;
    confirmed.current = {};
    const byMessage = order.partner
      ? data.partners.find((p) => p.name === order.partner)?.id
      : undefined;
    const byProduct = data.lastPartnerByProduct[normalizePlace(order.product.value)];
    const partnerId = byMessage ?? byProduct ?? keepPartner;
    setPartnerHint(byMessage ? 'message' : byProduct ? 'product' : null);
    const base: Form = {
      ...blank(partnerId),
      items: [catalogueItem(partnerId, order.product.value, order.quantity.value)],
      amount: order.amount.value === null ? '' : String(order.amount.value / 10 ** data.decimals),
      hour:
        order.hour.value !== null && data.slots.includes(order.hour.value)
          ? order.hour.value
          : null,
      place: order.place.value,
      phone: order.phone.state === 'ok' ? nationalPhone(order.phone.value) : order.phone.value,
    };
    const [next, zone] = withZoneFee(base, null);
    setForm(next);
    setFeeZone(zone);
    setMarks({
      product: order.product.state,
      amount: order.amount.state,
      place: order.place.state,
      phone: order.phone.state,
      hour:
        order.hour.value === null
          ? undefined
          : order.hour.value !== null && !data.slots.includes(order.hour.value)
            ? 'uncertain'
            : order.hour.state,
    });
    setErrors({});
  }

  /** Partenaire avec stock : le produit collé est rapproché de son catalogue (sinon à choisir). */
  function catalogueItem(partnerId: string, label: string, quantity: number): Item {
    const p = data.partners.find((x) => x.id === partnerId);
    if (!p?.stock) return { label, quantity };
    const key = normalizePlace(label);
    const hit = key
      ? (p.catalogue.find((c) => normalizePlace(c.label) === key) ??
        p.catalogue.find(
          (c) => normalizePlace(c.label).includes(key) || key.includes(normalizePlace(c.label)),
        ))
      : undefined;
    return hit ? { label: hit.label, quantity, productId: hit.id } : { label: '', quantity };
  }

  function onPaste(text: string) {
    setPaste(text);
    const parsed = parseWhatsApp(text, {
      country: data.country,
      decimals: data.decimals,
      partners: partnerNames,
    });
    setQueue(parsed);
    setIndex(0);
    setNotice(null);
    load(parsed[0], form.partnerId);
  }

  const set = (patch: Partial<Form>, field?: keyof Marks) => {
    confirmed.current = {}; // une confirmation vaut pour les valeurs confirmées, pas pour les suivantes
    let next: Form = { ...form, ...patch };
    if (patch.type === 'shipment') next = { ...next, amount: '0' };
    if ('place' in patch) {
      const [withFee, zone] = withZoneFee(next, feeZone);
      next = withFee;
      setFeeZone(zone);
    }
    if ('fee' in patch) setFeeZone(null);
    setForm(next);
    if (field) setMarks((m) => ({ ...m, [field]: undefined }));
    setErrors((e) => {
      const n = { ...e };
      for (const k of Object.keys(patch)) delete n[k];
      return n;
    });
  };

  function validate(launch: boolean) {
    const e: Record<string, string> = {};
    const req = tf('fields.required');
    if (!form.partnerId) e.partnerId = t('errors.partner');
    const stockPartner = data.partners.find((x) => x.id === form.partnerId);
    form.items.forEach((it, i) => {
      if (!it.label.trim()) e[`items.${i}`] = req;
      if (stockPartner?.stock) {
        const c = stockPartner.catalogue.find((x) => x.id === it.productId);
        if (!c) e[`items.${i}`] = tf('stock.chooseCatalogue');
        else if (form.type !== 'return') {
          const wanted = form.items
            .filter((x) => x.productId === c.id)
            .reduce((a, x) => a + x.quantity, 0);
          // En modification, la quantité déjà réservée par cette commande reste disponible pour elle.
          if (wanted > c.available + (initialQty.get(c.id) ?? 0))
            e[`items.${i}`] = tf('stock.stockShort', {
              n: Math.max(0, c.available + (initialQty.get(c.id) ?? 0)),
            });
        }
      }
    });
    if (form.type !== 'shipment' && parseAmount(form.amount, data.decimals) === null)
      e.amount = req;
    if (parseAmount(form.fee, data.decimals) === null) e.fee = req;
    if (!form.place.trim()) e.place = req;
    const p = checkPhone(form.phone, data.country);
    if (!p.ok) e.phone = tf(`fields.phoneErrors.${p.reason}`);
    if (launch && !form.driverId) e.driverId = t('errors.driver_required');
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function submit(launch: boolean) {
    if (saving || !validate(launch)) return;
    lastLaunch.current = launch;
    const confirm = confirmed.current;
    setSaving(true);
    const fields = {
      partnerId: form.partnerId,
      type: form.type,
      items: form.items.map((it) => ({
        label: it.label.trim(),
        quantity: it.quantity,
        productId: it.productId ?? null,
      })),
      amountToCollect: form.type === 'shipment' ? '0' : form.amount,
      fee: form.fee,
      shipmentCost: form.type === 'shipment' && form.shipmentCost ? form.shipmentCost : undefined,
      deliveryHour: form.hour,
      place: form.place.trim(),
      customerPhone: form.phone,
      note: form.note.trim() || undefined,
      confirmUnusual: confirm.unusual,
      confirmFlagged: confirm.flagged,
    };
    const r = editId
      ? await api<{ number: string }>(`/api/orders/${editId}`, 'PATCH', fields)
      : await api<{ number: string }>('/api/orders', 'POST', {
          ...fields,
          clientRequestId: requestId.current,
          driverId: form.driverId || null,
          launch,
          origin: paste.trim() ? 'paste' : 'form',
          confirmDuplicate: confirm.duplicate,
          relaunchOf,
        });
    setSaving(false);
    if (r.ok && editId) {
      router.push('/orders');
      router.refresh();
      return;
    }
    if (r.ok) {
      confirmed.current = {};
      requestId.current = crypto.randomUUID();
      setNotice({
        tone: 'ok',
        text: t(launch ? 'createdLaunched' : 'createdOk', { number: r.data.number }),
      });
      toast(t(launch ? 'createdLaunched' : 'createdOk', { number: r.data.number }));
      onCreated?.(r.data.number);
      // Fiche suivante du collage, sinon fiche vide avec le même partenaire (CDC § 8.3.2 B).
      if (index + 1 < queue.length) {
        setIndex(index + 1);
        load(queue[index + 1], form.partnerId);
      } else {
        setQueue([]);
        setPaste('');
        setForm(blank(form.partnerId));
        setMarks({});
        setFeeZone(null);
      }
      return;
    }
    if (r.code === 'flagged') {
      const f = (
        r.data as {
          flag?: {
            reason: string;
            by: string | null;
            createdAt: string;
            stats: Record<string, number>;
          };
        }
      ).flag;
      return setNotice({
        tone: 'warn',
        text: t('flagged', {
          reason: f?.reason ?? '',
          by: f?.by ?? '—',
          date: f
            ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(f.createdAt))
            : '',
          total: f?.stats.total ?? 0,
          delivered: f?.stats.delivered ?? 0,
          failed: f?.stats.failed ?? 0,
          cancelled: f?.stats.cancelled ?? 0,
        }),
        action: 'flagged',
      });
    }
    if (r.code === 'duplicate')
      return setNotice({
        tone: 'warn',
        text: t('duplicate', { number: String(r.data?.number ?? '') }),
        action: 'duplicate',
      });
    if (r.code === 'unusual_amount') {
      return setNotice({
        tone: 'warn',
        text: t('unusual', { amount: money(parseAmount(form.amount, data.decimals) ?? 0) }),
        action: 'unusual',
      });
    }
    if (r.code === 'stock' || r.code === 'stock_product' || r.code === 'stock_locked') {
      const available = (r.data as { available?: number } | undefined)?.available ?? 0;
      return setErrors({
        [r.field ?? 'items.0']:
          r.code === 'stock'
            ? tf('stock.stockShort', { n: available })
            : r.code === 'stock_locked'
              ? tf('errors.generic')
              : tf('stock.chooseCatalogue'),
      });
    }
    if (r.field === 'deliveryHour') return setErrors({ hour: t('errors.slot') });
    if (r.field)
      return setErrors({
        [r.field === 'amountToCollect'
          ? 'amount'
          : r.field === 'customerPhone'
            ? 'phone'
            : r.field]:
          r.code === 'invalid_phone' ? tf('fields.phoneErrors.invalid') : tf('fields.required'),
      });
    setNotice({
      tone: 'err',
      text:
        r.code === 'forbidden'
          ? tf('team.errors.forbidden')
          : r.code === 'network'
            ? tf('errors.network')
            : tf('errors.generic'),
    });
  }

  const cls = (field: keyof Marks, error?: string) =>
    `input${error ? ' err' : marks[field] === 'uncertain' ? ' uncertain' : marks[field] === 'missing' ? ' missing' : ''}`;
  const ok = (field: keyof Marks) =>
    marks[field] === 'ok' ? (
      <span className="suf mark-ok" title={t('fieldOk')}>
        <HugeiconsIcon icon={Tick02Icon} className="ico" />
      </span>
    ) : null;
  const hint = (field: keyof Marks, error?: string) =>
    error ? (
      <span className="help err">{error}</span>
    ) : marks[field] === 'missing' ? (
      <span className="help">{t('missingField')}</span>
    ) : marks[field] === 'uncertain' ? (
      <span className="help">{t('uncertainField')}</span>
    ) : null;
  const filled = Object.values(marks).filter((m) => m === 'ok').length;
  const missing = Object.values(marks).filter((m) => m !== 'ok' && m !== undefined).length;

  // Exemple prérempli (onboarding A-10) : analysé une seule fois, au premier affichage.
  useEffect(() => {
    if (initialPaste && !started.current) {
      started.current = true;
      onPaste(initialPaste);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- analyse unique de l'exemple
  }, []);

  if (!data.partners.length) {
    return (
      <div className="card card-b" style={{ textAlign: 'center', padding: 32 }}>
        <p>{t('noPartner')}</p>
        {!compact && (
          <Link className="btn btn-primary" href="/partners/new" style={{ marginTop: 12 }}>
            {t('addPartner')}
          </Link>
        )}
      </div>
    );
  }

  const split = !compact && !editId; // A-15 : collage à gauche, fiche à droite
  const typeSeg = !compact && (
    <div role="radiogroup" aria-label="Type" className="seg2">
      {(['delivery', 'shipment', 'return'] as const).map((type) => (
        <label key={type}>
          <input type="radio" name={`${id}-type`} checked={form.type === type} onChange={() => set({ type })} />
          {t(`types.${type}`)}
        </label>
      ))}
    </div>
  );
  return (
    <form
      noValidate
      className="stack-16"
      style={split ? undefined : { maxWidth: 760 }}
      onSubmit={(e) => {
        e.preventDefault();
        void submit(false);
      }}
    >
      {header ? (
        <div className="pgh">
          <div>
            <div className="crumb">{header.crumb}</div>
            <h1>{header.title}</h1>
            <p className="sub">{header.sub}</p>
          </div>
          <div className="acts">
            {typeSeg}
            {header.close}
          </div>
        </div>
      ) : (
        typeSeg
      )}
      <div className={split ? 'g-2 nform' : 'stack-16'}>

      {!editId && (
        <div className="field" style={{ marginBottom: 0 }}>
          <label htmlFor={`${id}-paste`} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <HugeiconsIcon icon={ClipboardIcon} className="ico" style={{ width: 16, height: 16 }} />
            {t('paste')}
          </label>
          <textarea
            id={`${id}-paste`}
            className="paste"
            autoFocus={!initial}
            placeholder={t('pastePlaceholder')}
            value={paste}
            onChange={(e) => onPaste(e.target.value)}
          />
          {paste.trim() &&
            (queue.length ? (
              <div className="banner ok" role="status" style={{ marginTop: 10 }}>
                <HugeiconsIcon icon={Tick02Icon} className="ico" />
                <span style={{ flex: 1 }}>
                  {t('recognized', { count: queue.length, filled, missing })}
                  {queue.length > 1 && ` · ${t('fiche', { n: index + 1, total: queue.length })}`}
                </span>
              </div>
            ) : (
              <span className="help">{t('nothing')}</span>
            ))}
          {split && <span className="help" style={{ marginTop: 8 }}>{t('multiPaste')}</span>}
        </div>
      )}
      <div className={split ? 'card nform-card' : 'stack-16'}>

      {notice && (
        <Banner tone={notice.tone} onClose={() => setNotice(null)} sticky={Boolean(notice.action)}>
          {notice.text}{' '}
          {notice.action && (
            <button
              type="button"
              className="link"
              style={{
                border: 0,
                background: 'none',
                padding: 0,
                cursor: 'pointer',
                font: 'inherit',
                fontWeight: 600,
              }}
              onClick={() => {
                setNotice(null);
                confirmed.current = { ...confirmed.current, [notice.action!]: true };
                void submit(lastLaunch.current);
              }}
            >
              {notice.action === 'unusual'
                ? t('confirmAmount')
                : editId
                  ? t('saveAnyway')
                  : t('createAnyway')}
            </button>
          )}
        </Banner>
      )}

      <div className={split ? 'form2' : 'card card-b form2'}>
        <div className="field full">
          <label htmlFor={`${id}-partner`}>{t('partner')}</label>
          <div className={`input${errors.partnerId ? ' err' : ''}`}>
            <select
              id={`${id}-partner`}
              value={form.partnerId}
              onChange={(e) => {
                setPartnerHint(null);
                // Changement de partenaire : les produits se rapprochent de son catalogue s'il gère un stock.
                set({
                  partnerId: e.target.value,
                  items: form.items.map((it) =>
                    catalogueItem(e.target.value, it.label, it.quantity),
                  ),
                });
              }}
            >
              <option value="" disabled>
                {t('partnerChoose')}
              </option>
              {data.partners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          {errors.partnerId ? (
            <span className="help err">{errors.partnerId}</span>
          ) : (
            partnerHint && (
              <span className="help">
                {t(partnerHint === 'message' ? 'partnerFromMessage' : 'partnerFromProduct')}
              </span>
            )
          )}
        </div>

        {form.items.map((it, i) => (
          <div
            key={i}
            className="full"
            style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}
          >
            <div className="field" style={{ flex: 1, minWidth: 0 }}>
              <label htmlFor={`${id}-item-${i}`}>{t('product')}</label>
              <div className={cls('product', errors[`items.${i}`])}>
                {partner?.stock ? (
                  <select
                    id={`${id}-item-${i}`}
                    value={it.productId ?? ''}
                    onChange={(e) => {
                      const c = partner.catalogue.find((x) => x.id === e.target.value);
                      if (!c) return;
                      // Prix habituel pré-rempli quand la quantité est 1 et le montant encore vide (CDC § 8.8.1).
                      const amount =
                        form.items.length === 1 &&
                        it.quantity === 1 &&
                        !form.amount &&
                        c.price !== null
                          ? String(c.price / 10 ** data.decimals)
                          : form.amount;
                      set(
                        {
                          amount,
                          items: form.items.map((x, j) =>
                            j === i ? { ...x, label: c.label, productId: c.id } : x,
                          ),
                        },
                        'product',
                      );
                    }}
                  >
                    <option value="" disabled>
                      {tf('stock.chooseProduct')}
                    </option>
                    {partner.catalogue.map((c) => (
                      <option
                        key={c.id}
                        value={c.id}
                        disabled={
                          c.available + (initialQty.get(c.id) ?? 0) <= 0 && form.type !== 'return'
                        }
                      >
                        {c.label} ·{' '}
                        {tf('stock.available', { n: c.available + (initialQty.get(c.id) ?? 0) })}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id={`${id}-item-${i}`}
                    list={`${id}-products`}
                    maxLength={120}
                    autoComplete="off"
                    placeholder={t('productPlaceholder')}
                    value={it.label}
                    onChange={(e) =>
                      set(
                        {
                          items: form.items.map((x, j) =>
                            j === i ? { ...x, label: e.target.value } : x,
                          ),
                        },
                        'product',
                      )
                    }
                  />
                )}
                {i === 0 && ok('product')}
              </div>
              {i === 0
                ? hint('product', errors[`items.${i}`])
                : errors[`items.${i}`] && <span className="help err">{errors[`items.${i}`]}</span>}
            </div>
            <div className="field">
              <span className="lbl">{t('quantity')}</span>
              <div className="qty num">
                <button
                  type="button"
                  aria-label={t('less')}
                  onClick={() =>
                    set({
                      items: form.items.map((x, j) =>
                        j === i ? { ...x, quantity: Math.max(1, x.quantity - 1) } : x,
                      ),
                    })
                  }
                >
                  <HugeiconsIcon icon={MinusSignIcon} className="ico" />
                </button>
                <input
                  aria-label={t('quantity')}
                  inputMode="numeric"
                  value={it.quantity}
                  onChange={(e) => {
                    const q = Math.min(
                      999,
                      Math.max(1, Number(e.target.value.replace(/\D/g, '')) || 1),
                    );
                    set({ items: form.items.map((x, j) => (j === i ? { ...x, quantity: q } : x)) });
                  }}
                />
                <button
                  type="button"
                  aria-label={t('more')}
                  onClick={() =>
                    set({
                      items: form.items.map((x, j) =>
                        j === i ? { ...x, quantity: Math.min(999, x.quantity + 1) } : x,
                      ),
                    })
                  }
                >
                  <HugeiconsIcon icon={PlusSignIcon} className="ico" />
                </button>
              </div>
            </div>
            {form.items.length > 1 && (
              <button
                type="button"
                className="menu-btn"
                style={{ marginBottom: 20 }}
                aria-label={t('removeProduct')}
                onClick={() => set({ items: form.items.filter((_, j) => j !== i) })}
              >
                <HugeiconsIcon icon={Cancel01Icon} className="ico" />
              </button>
            )}
          </div>
        ))}
        <datalist id={`${id}-products`}>
          {partner?.products.map((p) => (
            <option key={p} value={p} />
          ))}
        </datalist>
        {form.items.length < 20 && (
          <div className="full" style={{ marginTop: -8, marginBottom: 12 }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => set({ items: [...form.items, { label: '', quantity: 1 }] })}
            >
              <HugeiconsIcon icon={Add01Icon} className="ico" />
              {t('addProduct')}
            </button>
          </div>
        )}

        <div className="field">
          <label htmlFor={`${id}-amount`}>{t('amount')}</label>
          <div className={cls('amount', errors.amount)}>
            <input
              id={`${id}-amount`}
              className="num"
              inputMode={data.decimals ? 'decimal' : 'numeric'}
              disabled={form.type === 'shipment'}
              value={form.type === 'shipment' ? '0' : form.amount}
              onChange={(e) =>
                set({ amount: e.target.value.replace(/[^\d\s.,k]/gi, '') }, 'amount')
              }
            />
            {ok('amount')}
            <span className="suf">{symbol}</span>
          </div>
          {form.type === 'shipment' ? (
            <span className="help">{t('amountLocked')}</span>
          ) : (
            (hint('amount', errors.amount) ?? <span className="help">{t('amountHelp')}</span>)
          )}
        </div>

        <div className="field">
          <label htmlFor={`${id}-fee`}>{t('fee')}</label>
          <div className={`input${errors.fee ? ' err' : ''}`}>
            <input
              id={`${id}-fee`}
              className="num"
              inputMode={data.decimals ? 'decimal' : 'numeric'}
              value={form.fee}
              onChange={(e) => set({ fee: e.target.value.replace(/[^\d\s.,k]/gi, '') })}
            />
            <span className="suf">{symbol}</span>
          </div>
          {errors.fee ? (
            <span className="help err">{errors.fee}</span>
          ) : (
            feeZone && <span className="help">{t('feeFromZone', feeZone)}</span>
          )}
        </div>

        {form.type === 'shipment' && (
          <div className="field full">
            <label htmlFor={`${id}-ship`}>{t('shipmentCost')}</label>
            <div className={`input${errors.shipmentCost ? ' err' : ''}`} style={{ maxWidth: 240 }}>
              <input
                id={`${id}-ship`}
                className="num"
                inputMode="numeric"
                value={form.shipmentCost}
                onChange={(e) => set({ shipmentCost: e.target.value.replace(/[^\d\s.,]/g, '') })}
              />
              <span className="suf">{symbol}</span>
            </div>
          </div>
        )}

        <div>
          <PhoneField
            label={t('phone')}
            country={data.country}
            value={form.phone}
            error={errors.phone}
            autoComplete="off"
            onChange={(phone) => set({ phone }, 'phone')}
          />
          {!errors.phone && marks.phone && marks.phone !== 'ok' && (
            <p className="help" style={{ marginTop: -12, marginBottom: 12 }}>
              {t(marks.phone === 'missing' ? 'missingField' : 'uncertainField')}
            </p>
          )}
        </div>

        <div className="field">
          <label htmlFor={`${id}-place`}>{t('place')}</label>
          <div className={cls('place', errors.place)}>
            <input
              id={`${id}-place`}
              list={`${id}-places`}
              maxLength={120}
              autoComplete="off"
              placeholder={t('placePlaceholder')}
              value={form.place}
              onChange={(e) => set({ place: e.target.value }, 'place')}
            />
            {ok('place')}
          </div>
          <datalist id={`${id}-places`}>
            {data.places.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
          {hint('place', errors.place)}
        </div>

        <div className="field full">
          <span className="lbl" id={`${id}-hour`}>
            {t('hour')}
          </span>
          {data.slots.length ? (
            <div className="slots num" role="radiogroup" aria-labelledby={`${id}-hour`}>
              <label>
                <input
                  type="radio"
                  name={`${id}-hour-r`}
                  checked={form.hour === null}
                  onChange={() => set({ hour: null }, 'hour')}
                />
                {t('noHour')}
              </label>
              {data.slots.map((h) => (
                <label key={h}>
                  <input
                    type="radio"
                    name={`${id}-hour-r`}
                    checked={form.hour === h}
                    onChange={() => set({ hour: h }, 'hour')}
                  />
                  {h} h
                </label>
              ))}
            </div>
          ) : (
            <span className="muted">{t('noSlot')}</span>
          )}
          {hint('hour', errors.hour)}
        </div>

        {!compact && (
          <>
            {!editId && (
              <div className="field full">
                <label htmlFor={`${id}-driver`}>{t('driver')}</label>
                <div className={`input${errors.driverId ? ' err' : ''}`}>
                  <select
                    id={`${id}-driver`}
                    value={form.driverId}
                    onChange={(e) => set({ driverId: e.target.value })}
                  >
                    <option value="">{t('noDriver')}</option>
                    {data.drivers.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
                {errors.driverId && <span className="help err">{errors.driverId}</span>}
              </div>
            )}
            <div className="field full">
              <label htmlFor={`${id}-note`}>{t('note')}</label>
              <textarea
                id={`${id}-note`}
                className="ta"
                style={{ minHeight: 76 }}
                maxLength={500}
                placeholder={t(form.type === 'shipment' ? 'notePlaceholderShipment' : 'notePlaceholder')}
                value={form.note}
                onChange={(e) => set({ note: e.target.value })}
              />
            </div>
          </>
        )}
      </div>

      <div className="actions-bar">
        {!compact && !editId && (
          <button type="button" className="btn btn-ghost" style={{ marginRight: 'auto', paddingLeft: 0 }} onClick={() => router.back()}>
            {t('cancel')}
          </button>
        )}
        <button
          type="submit"
          className={compact || editId ? 'btn btn-primary' : 'btn btn-secondary'}
          disabled={saving}
          aria-busy={saving}
        >
          {editId ? (saving ? t('saving') : t('save')) : saving ? t('creating') : t('create')}
        </button>
        {!compact && !editId && (
          <button
            type="button"
            className="btn btn-primary"
            disabled={saving || !form.driverId}
            onClick={() => submit(true)}
          >
            {t('createLaunch')}
          </button>
        )}
      </div>
      </div>
      </div>
    </form>
  );
}
