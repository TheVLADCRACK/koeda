'use client';
import { formatMoney, hourTone, isUrgent, localMinutes, normalizePlace, waitDuration, waitTone } from '@koeda/core';
import { Add01Icon, Alert02Icon, Clock01Icon, MoreHorizontalIcon, Search01Icon, Timer02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { PipelineData, PipelineOrder } from '@/lib/pipeline-data';
import { Banner } from '../form/fields';
import { api } from '../team/api';
import { ActionDialog, type DialogKind } from './action-dialogs';
import { OrderDrawer } from './order-drawer';
import { loadReminders } from './reminders';
import { useMenuPosition } from '../form/menu-pos';

export type Perms = { create: boolean; edit: boolean; flag: boolean; dispute?: boolean; cancel: boolean; assign: boolean; launch: boolean; close: boolean; correct: boolean };
export type RunAction = (body: Record<string, unknown>) => Promise<boolean>;
type Tab = 'waiting' | 'running' | 'done';

const fold = (s: string) => normalizePlace(s);

/** Texte de la commande à recoller dans WhatsApp (menu ⋯ « Copier le texte »). */
export function orderText(o: PipelineOrder, money: (n: number) => string, t: (k: string, v?: Record<string, string | number>) => string) {
  return [
    `${o.number} · ${o.partner}`,
    ...o.items.map((it) => `${it.label} × ${it.quantity}`),
    `${t('copy.amount')} : ${money(o.amount)}`,
    `${t('copy.place')} : ${o.place}`,
    `${t('copy.phone')} : ${o.phoneLocal}`,
    o.deliveryHour !== null && `${t('copy.hour')} : ${t('hour', { h: o.deliveryHour })}`,
    o.note && `${t('copy.note')} : ${o.note}`,
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * Pipeline (A-13) : écran principal du dispatcher. Les données arrivent du serveur en un seul envoi ;
 * recherche, filtres et tri tournent dans le navigateur. Mise à jour après chaque action (pas de temps réel avant le lot 3).
 */
export function Pipeline({ data, perms, openId }: { data: PipelineData; perms: Perms; openId?: string }) {
  const t = useTranslations('pipeline');
  const tf = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [clock, setNow] = useState(() => Date.parse(data.now));
  const now = Math.max(clock, Date.parse(data.now)); // après une actualisation, l'heure du serveur fait foi
  const [q, setQ] = useState('');
  const [partner, setPartner] = useState('');
  const [driver, setDriver] = useState('');
  const [type, setType] = useState('');
  const [oldest, setOldest] = useState(false);
  const [groupBy, setGroupBy] = useState<'driver' | 'hour'>('driver');
  const [tab, setTab] = useState<Tab>('waiting');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [dialog, setDialog] = useState<{ kind: DialogKind; order: PipelineOrder } | null>(null);
  const [detail, setDetail] = useState<string | null>(openId ?? null);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const search = useRef<HTMLInputElement>(null);

  // Minuteurs : une mise à jour toutes les 30 s suffit (affichage à la minute).
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const money = (n: number) => formatMoney(n, data.currency, data.decimals, locale);
  const nowMinutes = localMinutes(new Date(now), data.timezone);
  const byId = useMemo(() => new Map(data.orders.map((o) => [o.id, o])), [data.orders]);

  const query = useDeferredValue(q); // la frappe reste fluide pendant le filtrage de centaines de cartes
  const visible = useMemo(() => {
    const needle = fold(query.trim());
    const digits = query.replace(/\D/g, '');
    const list = data.orders.filter((o) => {
      if (partner && o.partnerId !== partner) return false;
      if (driver && o.driverId !== driver) return false;
      if (type && o.type !== type) return false;
      if (!needle) return true;
      if (digits.length >= 3 && o.phone.replace(/\D/g, '').includes(digits)) return true;
      return [o.number, o.partner, o.place, o.driver ?? '', ...o.items.map((i) => i.label)].some((s) => fold(s).includes(needle));
    });
    return oldest ? [...list].reverse() : list;
  }, [data.orders, query, partner, driver, type, oldest]);

  const cutoff = Date.parse(data.cutoff);
  const waiting = visible.filter((o) => o.status === 'pending');
  const urgent = waiting.filter((o) => isUrgent({ deliveryHour: o.deliveryHour, waitedMs: now - Date.parse(o.createdAt) }, nowMinutes));
  const urgentIds = new Set(urgent.map((o) => o.id));
  const toAssign = waiting.filter((o) => !o.driverId && !urgentIds.has(o.id));
  const ready = waiting.filter((o) => o.driverId && !urgentIds.has(o.id));
  const running = visible.filter((o) => o.status === 'in_progress');
  const done = visible.filter((o) => o.status !== 'pending' && o.status !== 'in_progress' && o.closedAt && Date.parse(o.closedAt) >= cutoff);
  const postponed = visible.filter((o) => o.rescheduledText && o.status !== 'pending' && o.status !== 'in_progress');
  const count = (s: string) => done.filter((o) => o.status === s).length;
  const inProgressOf = (driverId: string) => data.orders.filter((o) => o.status === 'in_progress' && o.driverId === driverId).length;
  const launchable = [...selected].filter((id) => byId.get(id)?.status === 'pending' && byId.get(id)?.driverId);

  async function run(body: Record<string, unknown>) {
    if (busy) return false;
    setBusy(true);
    const r = await api('/api/orders/actions', 'POST', body);
    setBusy(false);
    if (r.ok) {
      setNotice(null);
      setSelected(new Set());
      router.refresh();
      void loadReminders(); // une commande lancée ou annulée n'a plus de rappel
      return true;
    }
    const known = ['invalid_transition', 'not_found', 'forbidden'].includes(r.code);
    if (r.code === 'invalid_transition' || r.code === 'not_found') router.refresh();
    setNotice({
      tone: 'err',
      text: known ? t(`errors.${r.code === 'invalid_transition' ? 'transition' : r.code}` as never) : r.code === 'network' ? tf('errors.network') : tf('errors.generic'),
    });
    return false;
  }

  function open(kind: DialogKind, order: PipelineOrder) {
    setDialog({ kind, order });
  }

  async function copy(o: PipelineOrder) {
    try {
      await navigator.clipboard.writeText(orderText(o, money, t as never));
      setNotice({ tone: 'ok', text: t('actions.copied') });
    } catch (error) {
      console.error('Copie impossible', error);
      setNotice({ tone: 'err', text: tf('errors.generic') });
    }
  }

  // Raccourcis (CDC § 10.2) : N nouvelle commande, / recherche, A affecter la carte active (ou la première à affecter).
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey || dialog || detail) return;
      const el = e.target as HTMLElement;
      if (el.closest('input, textarea, select, [contenteditable="true"], dialog')) return;
      if (e.key === '/') {
        e.preventDefault();
        search.current?.focus();
      } else if ((e.key === 'n' || e.key === 'N') && perms.create) {
        e.preventDefault();
        router.push('/orders/new');
      } else if ((e.key === 'a' || e.key === 'A') && perms.assign) {
        const focused = byId.get(el.closest<HTMLElement>('[data-order]')?.dataset.order ?? '');
        const target = focused?.status === 'pending' ? focused : [...urgent, ...toAssign].find((o) => !o.driverId);
        if (target) {
          e.preventDefault();
          open('assign', target);
        }
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const card = (o: PipelineOrder, opts: { small?: boolean } = {}) => (
    <OrderCard
      key={o.id}
      order={o}
      now={now}
      nowMinutes={nowMinutes}
      money={money}
      perms={perms}
      small={opts.small}
      selected={selected.has(o.id)}
      onSelect={(on) => setSelected((s) => {
        const n = new Set(s);
        if (on) n.add(o.id);
        else n.delete(o.id);
        return n;
      })}
      onOpen={() => setDetail(o.id)}
      onAction={(kind) => (kind === 'launch' ? void run({ ids: [o.id], action: 'launch' }) : kind === 'copy' ? void copy(o) : kind === 'history' ? setDetail(o.id) : open(kind, o))}
      busy={busy}
    />
  );

  const groups: [string, PipelineOrder[]][] = [];
  for (const o of running) {
    const key = groupBy === 'driver' ? (o.driver ?? '—') : o.deliveryHour === null ? t('noHour') : t('hour', { h: o.deliveryHour });
    const g = groups.find(([k]) => k === key);
    if (g) g[1].push(o);
    else groups.push([key, [o]]);
  }
  if (groupBy === 'hour') groups.sort(([a], [b]) => (a === t('noHour') ? 1 : b === t('noHour') ? -1 : parseInt(a) - parseInt(b)));
  const filtered = q || partner || driver || type;
  const date = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: data.timezone }).format(new Date(now));
  const detailOrder = detail ? byId.get(detail) : undefined;

  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb">{tf('orders.crumbOrders')} / {tf('orders.crumbPipeline')}</div>
          <h1>{t('title')}</h1>
          <p className="sub num" style={{ textTransform: 'none' }}>
            {t('subtitle', { date: date.charAt(0).toUpperCase() + date.slice(1), count: waiting.length + running.length + done.length })}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {perms.launch && launchable.length > 0 && (
            <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => run({ ids: launchable, action: 'launch' })}>
              {t('launchSelection', { n: launchable.length })}
            </button>
          )}
          {perms.create && (
            <Link className="btn btn-primary btn-sm" href="/orders/new">
              <HugeiconsIcon icon={Add01Icon} className="ico" />
              {t('newOrder')}
              <span className="kbd" aria-hidden="true">N</span>
            </Link>
          )}
        </div>
      </div>

      {notice && (
        <div style={{ marginBottom: 12 }}>
          <Banner tone={notice.tone} onClose={() => setNotice(null)}>{notice.text}</Banner>
        </div>
      )}

      <div className="toolbar">
        <div className="input srch">
          <HugeiconsIcon icon={Search01Icon} className="ico" style={{ color: 'var(--text-muted)' }} />
          <input ref={search} type="search" aria-label={t('search')} placeholder={t('search')} value={q} onChange={(e) => setQ(e.target.value)} />
          <span className="kbd" aria-hidden="true">/</span>
        </div>
        <Select label={t('allPartners')} value={partner} onChange={setPartner} options={uniq(data.orders.map((o) => [o.partnerId, o.partner]))} />
        <Select label={t('allDrivers')} value={driver} onChange={setDriver} options={data.drivers.map((d) => [d.id, d.name])} />
        <Select label={t('allTypes')} value={type} onChange={setType} options={(['delivery', 'shipment', 'return'] as const).map((k) => [k, tf(`orders.types.${k}`)])} />
        <button type="button" className="btn btn-ghost btn-sm" aria-pressed={oldest} onClick={() => setOldest(!oldest)}>
          {oldest ? t('oldest') : t('newest')}
        </button>
      </div>

      <div className="mtabs" role="tablist">
        {(['waiting', 'running', 'done'] as const).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className="num" onClick={() => setTab(k)}>
            {t(k)} {k === 'waiting' ? waiting.length : k === 'running' ? running.length : done.length}
          </button>
        ))}
      </div>

      <div className="cols">
        <section className={`col${tab === 'waiting' ? ' on' : ''}`} aria-labelledby="col-waiting">
          <div className="col-h">
            <h2 id="col-waiting">{t('waiting')}</h2>
            <span className={`cnt num${waiting.length ? ' red' : ''}`}>{waiting.length}</span>
          </div>
          {urgent.length > 0 && (
            <div className="late">
              <div className="lh">
                <HugeiconsIcon icon={Alert02Icon} className="ico" style={{ width: 14, height: 14 }} />
                {t('urgent', { n: urgent.length })}
              </div>
              {urgent.map((o) => card(o))}
            </div>
          )}
          <Group title={t('toAssign')} count={toAssign.length}>{toAssign.map((o) => card(o))}</Group>
          <Group title={t('ready')} count={ready.length}>{ready.map((o) => card(o))}</Group>
          {!waiting.length && (
            <div className="col-empty" style={{ textAlign: 'center' }}>
              {filtered ? (
                t('noMatch')
              ) : (
                <>
                  <b style={{ color: 'var(--text)' }}>{t('empty')}</b>
                  <div>{t('emptyHelp')}</div>
                </>
              )}
            </div>
          )}
        </section>

        <section className={`col${tab === 'running' ? ' on' : ''}`} aria-labelledby="col-running">
          <div className="col-h">
            <h2 id="col-running">{t('running')}</h2>
            <span className="cnt num">{running.length}</span>
            <label className="x">
              <select aria-label={t('running')} value={groupBy} onChange={(e) => setGroupBy(e.target.value as 'driver' | 'hour')}>
                <option value="driver">{t('byDriver')}</option>
                <option value="hour">{t('byHour')}</option>
              </select>
            </label>
          </div>
          {groups.map(([key, list]) => (
            <Group key={key} title={key} count={list.length} plain>{list.map((o) => card(o, { small: true }))}</Group>
          ))}
          {!running.length && <div className="col-empty">{filtered ? t('noMatch') : t('nothingHere')}</div>}
        </section>

        <section className={`col${tab === 'done' ? ' on' : ''}`} aria-labelledby="col-done">
          <div className="col-h">
            <h2 id="col-done">{t('doneToday')}</h2>
            <span className="cnt num">{done.length}</span>
          </div>
          <div className="done-sum num">
            <div><b>{count('delivered')}</b>{t('sumDelivered')}</div>
            <div><b style={{ color: 'var(--danger-text)' }}>{count('failed')}</b>{t('sumFailed')}</div>
            <div><b>{count('cancelled')}</b>{t('sumCancelled')}</div>
          </div>
          {done.map((o) => card(o, { small: true }))}
          {!done.length && <div className="col-empty">{filtered ? t('noMatch') : t('nothingHere')}</div>}
          {postponed.length > 0 && (
            <Group title={t('postponed')} count={postponed.length}>
              {postponed.map((o) => (
                <div key={o.id} className="oc small" data-order={o.id} tabIndex={0} onClick={() => setDetail(o.id)} onKeyDown={(e) => e.key === 'Enter' && setDetail(o.id)}>
                  <div className="r1">
                    <b>{o.partner}</b>
                    <span className="bdg rep">{t('badges.postponed')}</span>
                    {perms.create && (
                      <span className="end">
                        <Link className="btn btn-ghost btn-sm" href={`/orders/new?from=${o.id}&as=duplicate`} onClick={(e) => e.stopPropagation()}>
                          {t('actions.duplicate')}
                        </Link>
                      </span>
                    )}
                  </div>
                  <div className="m">« {o.rescheduledText} »</div>
                </div>
              ))}
            </Group>
          )}
        </section>
      </div>

      {dialog && (
        <ActionDialog
          kind={dialog.kind}
          order={dialog.order}
          data={data}
          money={money}
          perms={perms}
          inProgressOf={inProgressOf}
          busy={busy}
          run={run}
          onClose={() => setDialog(null)}
        />
      )}
      {detailOrder && (
        <OrderDrawer
          order={detailOrder}
          data={data}
          money={money}
          perms={perms}
          busy={busy}
          onClose={() => setDetail(null)}
          onAction={(kind) => (kind === 'launch' ? void run({ ids: [detailOrder.id], action: 'launch' }) : kind === 'copy' ? void copy(detailOrder) : kind !== 'history' && open(kind, detailOrder))}
        />
      )}
    </>
  );
}

const uniq = (pairs: [string, string][]) => [...new Map(pairs)].sort((a, b) => a[1].localeCompare(b[1]));

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <div className="input" style={{ width: 'auto' }}>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{label}</option>
        {options.map(([id, name]) => (
          <option key={id} value={id}>{name}</option>
        ))}
      </select>
    </div>
  );
}

function Group({ title, count, children, plain }: { title: string; count: number; children: ReactNode; plain?: boolean }) {
  if (!count) return null;
  return (
    <>
      <div className="grp" style={plain ? { textTransform: 'none', fontSize: 13, color: 'var(--text-secondary)' } : undefined}>
        <span>{title}</span>
        <span className="num">{count}</span>
      </div>
      {children}
    </>
  );
}

export type CardAction = DialogKind | 'launch' | 'copy' | 'history';

/** Actions du menu ⋯ selon le statut (CDC § 8.3.3) ; l'action principale reste sur la carte. */
export function menuActions(o: PipelineOrder, perms: Perms): { kind: CardAction | 'edit' | 'duplicate' | 'return'; danger?: boolean }[] {
  const list: { kind: CardAction | 'edit' | 'duplicate' | 'return'; danger?: boolean; ok: boolean }[] =
    o.status === 'pending'
      ? [
          { kind: 'edit', ok: perms.edit },
          { kind: 'assign', ok: perms.assign && !!o.driverId },
          { kind: 'copy', ok: true },
          { kind: 'history', ok: true },
          { kind: 'flag', ok: perms.flag && !o.flagged },
          { kind: 'cancel', danger: true, ok: perms.cancel },
        ]
      : o.status === 'in_progress'
        ? [
            { kind: 'assign', ok: perms.assign },
            { kind: 'deliver', ok: perms.close },
            { kind: 'fail', ok: perms.close },
            { kind: 'edit', ok: perms.edit },
            { kind: 'copy', ok: true },
            { kind: 'history', ok: true },
            { kind: 'flag', ok: perms.flag && !o.flagged },
            { kind: 'cancel', danger: true, ok: perms.cancel },
          ]
        : [
            { kind: 'correct', ok: perms.correct },
            { kind: 'return', ok: perms.create && o.status === 'failed' },
            { kind: 'duplicate', ok: perms.create && !!o.rescheduledText },
            { kind: 'copy', ok: true },
            { kind: 'history', ok: true },
            { kind: 'flag', ok: perms.flag && !o.flagged },
            { kind: 'dispute', ok: !!perms.dispute },
          ];
  return list.filter((a) => a.ok);
}

function OrderCard({
  order: o,
  now,
  nowMinutes,
  money,
  perms,
  small,
  selected,
  onSelect,
  onOpen,
  onAction,
  busy,
}: {
  order: PipelineOrder;
  now: number;
  nowMinutes: number;
  money: (n: number) => string;
  perms: Perms;
  small?: boolean;
  selected: boolean;
  onSelect: (on: boolean) => void;
  onOpen: () => void;
  onAction: (kind: CardAction) => void;
  busy: boolean;
}) {
  const t = useTranslations('pipeline');
  const tr = useTranslations('reasons');
  const waited = now - Date.parse(o.createdAt);
  const w = waitDuration(waited);
  const pending = o.status === 'pending';
  const closed = !pending && o.status !== 'in_progress';
  const tone = hourTone(o.deliveryHour, nowMinutes);
  const items = o.items.map((it) => `${it.label} × ${it.quantity}`).join(', ');
  const reason = o.closeReason && (o.closeReason.label ?? (o.closeReason.key ? tr(`defaults.${o.closeReason.key}` as never) : o.closeReason.text));
  const primary = pending && (o.driverId ? perms.launch && 'launch' : perms.assign && 'assign');
  const badge = closed ? ({ delivered: 'ok', failed: 'ko', cancelled: 'can' } as Record<string, string>)[o.status] : null;

  return (
    <div
      className={`oc${small ? ' small' : ''}${selected ? ' sel' : ''}`}
      data-order={o.id}
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => e.target === e.currentTarget && e.key === 'Enter' && onOpen()}
    >
      <div className="r1">
        {pending && o.driverId && perms.launch && (
          <input type="checkbox" aria-label={t('select', { number: o.number })} checked={selected} onClick={(e) => e.stopPropagation()} onChange={(e) => onSelect(e.target.checked)} />
        )}
        <b>{o.partner}</b>
        {badge && <span className={`bdg ${badge}`}>{t(`badges.${o.status}`)}</span>}
        {o.rescheduledText && closed && <span className="bdg rep">{t('badges.postponed')}</span>}
        {o.flagged && <span className="bdg ko">{t('badges.flagged')}</span>}
        {o.origin === 'partner' && <span className="bdg part">{t('badges.partner')}</span>}
        {o.type !== 'delivery' && <span className={`bdg ${o.type === 'shipment' ? 'exp' : 'ret'}`}>{t(`badges.${o.type}`)}</span>}
        <span className="end">
          {pending && (
            <span className={`tm num ${waitTone(waited)}`} title={t('waitLabel')}>
              <HugeiconsIcon icon={Timer02Icon} className="ico" />
              {t(`wait.${w.unit}`, { n: w.n })}
            </span>
          )}
          <CardMenu order={o} perms={perms} onAction={onAction} />
        </span>
      </div>
      <div>{items}</div>
      <div className="m num">
        {o.place}
        {!small && ` · ${o.phoneLocal}`}
        {o.driver && pending && (
          <>
            {' · '}
            <b style={{ color: 'var(--text-secondary)' }}>{o.driver}</b>
          </>
        )}
        {closed && o.driver && ` · ${o.driver}`}
        {closed && reason && ` · ${reason}`}
      </div>
      <div className="r3 num">
        <span className="amt">{money(o.amount)}</span>
        {!small && <span className="m">{t('fee', { fee: money(o.fee) })}</span>}
        {o.deliveryHour !== null && !closed && (
          <span className={`tm ${tone === 'neutral' ? '' : tone}`} title={t('hourLabel')}>
            <HugeiconsIcon icon={Clock01Icon} className="ico" />
            {t('hour', { h: o.deliveryHour })}
          </span>
        )}
      </div>
      {closed && o.rescheduledText && <div className="m">{t('rescheduleText')} « {o.rescheduledText} »</div>}
      {primary && (
        <div className="act">
          <button type="button" className="btn btn-primary" disabled={busy} onClick={(e) => { e.stopPropagation(); onAction(primary); }}>
            {t(primary)}
          </button>
        </div>
      )}
    </div>
  );
}

/** Menu ⋯ d'une carte ; Échap ou un clic ailleurs le ferme. */
export function CardMenu({ order, perms, onAction }: { order: PipelineOrder; perms: Perms; onAction: (kind: CardAction) => void }) {
  const t = useTranslations('pipeline');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const anchor = useRef<HTMLButtonElement>(null);
  const closeMenu = useCallback(() => setOpen(false), []);
  const [menuStyle, placeMenu] = useMenuPosition(open, anchor, closeMenu);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);
  const actions = menuActions(order, perms);
  if (!actions.length) return null;
  const label = (k: string) => t(`actions.${{ assign: order.status === 'in_progress' ? 'reassign' : 'changeDriver', return: 'createReturn' }[k] ?? k}` as never);
  return (
    <div className="omenu" ref={ref} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <button ref={anchor} type="button" className="menu-btn" style={{ width: 28, height: 28 }} aria-label={t('actions.more')} aria-haspopup="menu" aria-expanded={open} onClick={() => { placeMenu(); setOpen(!open); }}>
        <HugeiconsIcon icon={MoreHorizontalIcon} className="ico" />
      </button>
      {open && (
        <div className="omenu-list" role="menu" style={menuStyle}>
          {actions.map((a) => (
            <button
              key={a.kind}
              type="button"
              role="menuitem"
              className={a.danger ? 'danger' : undefined}
              onClick={() => {
                setOpen(false);
                if (a.kind === 'edit') router.push(`/orders/${order.id}/edit`);
                else if (a.kind === 'duplicate' || a.kind === 'return') router.push(`/orders/new?from=${order.id}&as=${a.kind}`);
                else onAction(a.kind);
              }}
            >
              {label(a.kind)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
