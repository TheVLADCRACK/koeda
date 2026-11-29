'use client';
import { displayPhone } from '@koeda/core';
import { Call02Icon, Cancel01Icon, WhatsappIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import type { PipelineData, PipelineOrder } from '@/lib/pipeline-data';
import { api } from '../team/api';
import { CardMenu, type CardAction, type Perms } from './pipeline';
import { ReminderPicker } from './reminders';

type Event = {
  kind: string;
  from: string | null;
  to: string | null;
  actorType: string;
  actor: string | null;
  reasonKey: string | null;
  reasonLabel: string | null;
  text: string | null;
  at: string;
};

/** Détail d'une commande (A-16) : panneau latéral sans quitter le pipeline, historique horodaté chargé à l'ouverture. */
export function OrderDrawer({
  order: o,
  data,
  money,
  perms,
  busy,
  onClose,
  onAction,
}: {
  order: PipelineOrder;
  data: PipelineData;
  money: (n: number) => string;
  perms: Perms;
  busy: boolean;
  onClose: () => void;
  onAction: (kind: CardAction) => void;
}) {
  const t = useTranslations('pipeline');
  const tf = useTranslations();
  const locale = useLocale();
  const [events, setEvents] = useState<Event[] | 'error' | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  // Recharger l'historique quand la commande change (après une action).
  const version = `${o.id}:${o.status}:${o.driverId}:${o.fee}:${o.amount}`;

  useEffect(() => {
    let live = true;
    void api<{ events: Event[] }>(`/api/orders/${o.id}/events`, 'GET').then((r) => live && setEvents(r.ok ? r.data.events : 'error'));
    return () => {
      live = false;
    };
  }, [o.id, version]);

  useEffect(() => {
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('dialog[open]') && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const time = (iso: string) => new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone: data.timezone }).format(new Date(iso));
  const dayTime = (iso: string) =>
    new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: data.timezone }).format(new Date(iso));
  const status = (s: string | null) => (s ? t(`badges.${s}` as never) : '—');
  const reason = (e: Event) => e.reasonLabel ?? (e.reasonKey ? tf(`reasons.defaults.${e.reasonKey}` as never) : null);

  function describe(e: Event) {
    const actor = e.actor ?? t('events.someone');
    if (e.kind === 'assigned' || e.kind === 'reassigned') return t(`events.${e.kind}`, { driver: e.text ?? '—', actor });
    if (e.kind === 'corrected') return t('events.corrected', { from: status(e.from), to: status(e.to), actor });
    if (e.kind === 'edited') {
      const ch = parseChange(e.text);
      const field = ch ? t(`fields.${ch.field}` as never) : '';
      if (!ch || !('from' in ch) || ch.field === 'partnerId') return t('events.edited', { field, actor });
      const fmt = (v: unknown) =>
        v === null || v === undefined ? '—' : ['amountToCollect', 'fee', 'shipmentCost'].includes(ch.field) ? money(Number(v)) : ch.field === 'deliveryHour' ? t('hour', { h: Number(v) }) : ch.field === 'type' ? tf(`orders.types.${String(v)}` as never) : String(v);
      return t('events.editedValues', { field, from: fmt(ch.from), to: fmt(ch.to), actor });
    }
    return ['created', 'launched', 'delivered', 'failed', 'cancelled'].includes(e.kind) ? t(`events.${e.kind as 'created'}`, { actor }) : e.kind;
  }

  const closed = o.status !== 'pending' && o.status !== 'in_progress';
  const footer: { kind: CardAction; primary?: boolean }[] =
    o.status === 'pending'
      ? [
          ...(perms.cancel ? [{ kind: 'cancel' as const }] : []),
          ...(o.driverId ? (perms.launch ? [{ kind: 'launch' as const, primary: true }] : []) : perms.assign ? [{ kind: 'assign' as const, primary: true }] : []),
        ]
      : o.status === 'in_progress'
        ? [...(perms.assign ? [{ kind: 'assign' as const }] : []), ...(perms.close ? [{ kind: 'fail' as const }, { kind: 'deliver' as const, primary: true }] : [])]
        : perms.correct
          ? [{ kind: 'correct' as const }]
          : [];
  const label = (k: CardAction) =>
    k === 'assign' ? t(o.status === 'in_progress' ? 'actions.reassign' : 'assign') : k === 'launch' ? t('launch') : t(`actions.${k}` as never);
  const wa = o.phone.replace(/\D/g, '');

  return (
    <>
      <div className="drawer-bg" onClick={onClose} />
      <div className="drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title" tabIndex={-1} ref={panel}>
        <div className="drawer-h">
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2 id="drawer-title">
              {o.partner}
              <span className={`bdg ${{ pending: 'can', in_progress: 'run', delivered: 'ok', failed: 'ko', cancelled: 'can' }[o.status]}`}>{t(`badges.${o.status}`)}</span>
              {o.rescheduledText && <span className="bdg rep">{t('badges.postponed')}</span>}
              {o.flagged && <span className="bdg ko">{t('badges.flagged')}</span>}
            </h2>
            <p className="muted num" style={{ fontSize: 13 }}>
              {t('drawer.meta', { number: o.number, time: time(o.createdAt), origin: t(`drawer.origin.${o.origin}` as never) })}
            </p>
          </div>
          <CardMenu order={o} perms={perms} onAction={onAction} />
          <button type="button" className="menu-btn" aria-label={t('drawer.close')} onClick={onClose}>
            <HugeiconsIcon icon={Cancel01Icon} className="ico" />
          </button>
        </div>
        <div className="drawer-b">
          <div className="obj num" style={{ fontSize: 14 }}>
            <b>{t('drawer.collect', { amount: money(o.amount) })}</b>
            <span className="muted">
              {' · '}
              {t('drawer.fee', { amount: money(o.fee) })} · {t('drawer.net', { amount: money(o.amount - o.fee) })}
            </span>
          </div>
          <dl className="kv">
            <dt>{t('drawer.product')}</dt>
            <dd>{o.items.map((it) => `${it.label} × ${it.quantity}`).join(', ')}</dd>
            <dt>{t('drawer.customer')}</dt>
            <dd className="num">
              {displayPhone(o.phone)}
              <span style={{ display: 'inline-flex', flexWrap: 'wrap', gap: 12, marginLeft: 10 }}>
                <a className="link" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }} href={`tel:${o.phone}`}>
                  <HugeiconsIcon icon={Call02Icon} className="ico" style={{ width: 14, height: 14 }} />
                  {t('drawer.call')}
                </a>
                <a className="link" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }} href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer">
                  <HugeiconsIcon icon={WhatsappIcon} className="ico" style={{ width: 14, height: 14 }} />
                  {t('drawer.whatsapp')}
                </a>
              </span>
            </dd>
            <dt>{t('drawer.place')}</dt>
            <dd>{o.place}</dd>
            <dt>{t('drawer.hour')}</dt>
            <dd className="num">{o.deliveryHour === null ? t('drawer.none') : t('hour', { h: o.deliveryHour })}</dd>
            <dt>{t('drawer.driver')}</dt>
            <dd>{o.driver ?? t('drawer.none')}</dd>
            <dt>{t('drawer.type')}</dt>
            <dd>{tf(`orders.types.${o.type}`)}</dd>
            {o.note && (
              <>
                <dt>{t('drawer.note')}</dt>
                <dd>{o.note}</dd>
              </>
            )}
            {closed && o.closeReason && (o.closeReason.key || o.closeReason.label || o.closeReason.text) && (
              <>
                <dt>{t('drawer.reason')}</dt>
                <dd>{[o.closeReason.label ?? (o.closeReason.key && tf(`reasons.defaults.${o.closeReason.key}` as never)), o.closeReason.text].filter(Boolean).join(' · ')}</dd>
              </>
            )}
            {o.rescheduledText && (
              <>
                <dt>{t('drawer.reschedule')}</dt>
                <dd>{t('rescheduleText')} « {o.rescheduledText} »</dd>
              </>
            )}
          </dl>
          {o.status === 'pending' && (
            <div style={{ marginBottom: 18 }}>
              <ReminderPicker orderId={o.id} />
            </div>
          )}
          <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 10 }}>{t('drawer.history')}</h3>
          {events === null ? (
            <p className="muted">{t('drawer.loading')}</p>
          ) : events === 'error' ? (
            <p className="muted">{t('drawer.loadError')}</p>
          ) : (
            <div className="tl">
              {events.map((e, i) => (
                <div key={i}>
                  <div>{describe(e)}</div>
                  {(reason(e) || (e.text && e.kind !== 'edited' && e.kind !== 'assigned' && e.kind !== 'reassigned')) && (
                    <div className="muted">{[reason(e), e.kind !== 'edited' && e.kind !== 'assigned' && e.kind !== 'reassigned' ? e.text : null].filter(Boolean).join(' · ')}</div>
                  )}
                  <div className="when num">{dayTime(e.at)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
        {footer.length > 0 && (
          <div className="drawer-f">
            {footer.map((a) => (
              <button key={a.kind} type="button" className={`btn ${a.primary ? 'btn-primary' : 'btn-secondary'}`} disabled={busy} onClick={() => onAction(a.kind)}>
                {label(a.kind)}
              </button>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

function parseChange(text: string | null): { field: string; from?: unknown; to?: unknown } | null {
  try {
    return text ? (JSON.parse(text) as { field: string }) : null;
  } catch {
    return null; // texte libre d'un ancien événement : affiché tel quel ailleurs
  }
}
