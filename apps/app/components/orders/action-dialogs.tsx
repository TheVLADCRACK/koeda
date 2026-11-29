'use client';
import { useTranslations } from 'next-intl';
import { Alert02Icon } from '@hugeicons/core-free-icons';
import { displayPhone } from '@koeda/core';
import { useRouter } from 'next/navigation';
import { useId, useMemo, useState } from 'react';
import { api } from '../team/api';
import type { PipelineData, PipelineOrder, Reason } from '@/lib/pipeline-data';
import { Dialog } from '../form/dialog';
import type { Perms, RunAction } from './pipeline';

export type DialogKind = 'assign' | 'deliver' | 'fail' | 'cancel' | 'correct' | 'flag' | 'dispute';

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');

/** Boîtes de confirmation du pipeline (A-14, A-17). Le bouton reste désactivé pendant l'envoi : pas de double effet. */
export function ActionDialog(props: {
  kind: DialogKind;
  order: PipelineOrder;
  data: PipelineData;
  money: (n: number) => string;
  perms: Perms;
  inProgressOf: (driverId: string) => number;
  busy: boolean;
  run: RunAction;
  onClose: () => void;
}) {
  if (props.kind === 'assign') return <AssignDialog {...props} />;
  if (props.kind === 'deliver') return <DeliverDialog {...props} />;
  if (props.kind === 'flag') return <FlagDialog {...props} />;
  if (props.kind === 'dispute') return <DisputeDialog {...props} />;
  return <CloseDialog {...props} kind={props.kind} />;
}

type Props = Parameters<typeof ActionDialog>[0];

function Summary({ order, money }: { order: PipelineOrder; money: (n: number) => string }) {
  return (
    <div className="obj num">
      <b>{order.number}</b> · {order.partner}
      <div className="muted">
        {order.items.map((it) => `${it.label} × ${it.quantity}`).join(', ')} · {order.place} · {money(order.amount)}
        {order.driver && ` · ${order.driver}`}
      </div>
    </div>
  );
}

/** Affecter un livreur (A-14) : quartiers habituels sur 30 jours et commandes en cours ; flèches puis Entrée. */
function AssignDialog({ order, data, perms, inProgressOf, busy, run, onClose }: Props) {
  const t = useTranslations('pipeline');
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return data.drivers.filter((d) => !needle || d.name.toLowerCase().includes(needle) || d.places.some((p) => p.toLowerCase().includes(needle)));
  }, [data.drivers, q]);
  const [index, setIndex] = useState(() => Math.max(0, list.findIndex((d) => d.id !== order.driverId)));
  const chosen = list[Math.min(index, list.length - 1)];
  const reassign = order.status === 'in_progress';
  const canLaunch = !reassign && perms.launch;

  async function submit(launch: boolean) {
    if (!chosen || chosen.id === order.driverId) return;
    if (await run({ ids: [order.id], action: 'assign', driverId: chosen.id, launch })) onClose();
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={t(reassign ? 'assignDialog.reassignTitle' : 'assignDialog.title')}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>{t('back')}</button>
          <button type="button" className={canLaunch ? 'btn btn-secondary' : 'btn btn-primary'} disabled={busy || !chosen || chosen.id === order.driverId} onClick={() => submit(false)}>
            {t(reassign ? 'assignDialog.reassign' : 'assignDialog.assign')}
          </button>
          {canLaunch && (
            <button type="button" className="btn btn-primary" disabled={busy || !chosen || chosen.id === order.driverId} onClick={() => submit(true)}>
              {t('assignDialog.assignLaunch')}
            </button>
          )}
        </>
      }
    >
      {!data.drivers.length ? (
        <p className="muted">{t('assignDialog.noDrivers')}</p>
      ) : (
        <>
          <div className="input">
            <input
              autoFocus
              type="search"
              aria-label={t('assignDialog.search')}
              placeholder={t('assignDialog.search')}
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setIndex(0);
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') { e.preventDefault(); setIndex((i) => Math.min(list.length - 1, i + 1)); }
                if (e.key === 'ArrowUp') { e.preventDefault(); setIndex((i) => Math.max(0, i - 1)); }
                if (e.key === 'Enter') { e.preventDefault(); void submit(false); }
              }}
            />
          </div>
          <div className="drivers-list" role="listbox" aria-label={t('assignDialog.title')}>
            {list.map((d, i) => (
              <button key={d.id} type="button" role="option" aria-selected={chosen?.id === d.id} onClick={() => setIndex(i)} onDoubleClick={() => submit(false)}>
                <span className="avatar">{initials(d.name)}</span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <b>{d.name}</b>
                  {d.id === order.driverId && <span className="muted"> · {t('assignDialog.current')}</span>}
                  <span className="m" style={{ display: 'block' }}>{d.places.length ? d.places.join(', ') : t('assignDialog.noPlaces')}</span>
                </span>
                <span className="cnt num">{t('assignDialog.inProgress', { n: inProgressOf(d.id) })}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </Dialog>
  );
}

function DeliverDialog({ order, money, busy, run, onClose }: Props) {
  const t = useTranslations('pipeline');
  return (
    <Dialog
      open
      onClose={onClose}
      title={t('deliverDialog.title')}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>{t('back')}</button>
          <button type="button" className="btn btn-primary" disabled={busy} aria-busy={busy} onClick={async () => (await run({ ids: [order.id], action: 'deliver' })) && onClose()}>
            {busy ? t('sending') : t('deliverDialog.confirm')}
          </button>
        </>
      }
    >
      <Summary order={order} money={money} />
      <p>{t('deliverDialog.lead', { driver: order.driver ?? '—', amount: money(order.amount) })}</p>
    </Dialog>
  );
}

/** Échec, annulation ou correction (A-17) : motif, texte, case « Reporter » décochée par défaut. */
function CloseDialog({ kind, order, data, money, busy, run, onClose }: Props & { kind: 'fail' | 'cancel' | 'correct' }) {
  const t = useTranslations('pipeline');
  const tr = useTranslations('reasons');
  const id = useId();
  const reasons: Reason[] = kind === 'fail' ? data.reasons.failure : kind === 'cancel' ? data.reasons.cancel : [];
  const [reason, setReason] = useState<string | null | undefined>(undefined); // null = « Autre »
  const [text, setText] = useState('');
  const [postpone, setPostpone] = useState(false);
  const [proposal, setProposal] = useState('');
  const [to, setTo] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const textRequired = kind !== 'cancel' || reason === null;
  const min = kind === 'cancel' ? 3 : 10;
  const ns = kind === 'fail' ? 'failDialog' : kind === 'cancel' ? 'cancelDialog' : 'correctDialog';
  const name = (r: Reason) => r.label ?? tr(`defaults.${r.key}` as never);

  async function submit() {
    if (kind !== 'correct' && reason === undefined) return setError(t('reasonRequired'));
    if (kind === 'correct' && !to) return setError(t('reasonRequired'));
    if (textRequired && text.trim().length < min) return setError(t('minChars'));
    const ok = await run({
      ids: [order.id],
      action: kind,
      ...(kind !== 'correct' && { reasonId: reason }),
      ...(kind === 'correct' && { to }),
      text: text.trim() || undefined,
      reschedule: kind !== 'correct' && postpone && proposal.trim() ? proposal.trim() : undefined,
    });
    if (ok) onClose();
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={t(`${ns}.title`)}
      icon={kind === 'correct' ? undefined : Alert02Icon}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>{t(kind === 'correct' ? 'back' : 'cancelAction')}</button>
          <button type="button" className={kind === 'correct' ? 'btn btn-primary' : 'btn btn-danger'} disabled={busy} aria-busy={busy} onClick={submit}>
            {busy ? t('sending') : t(`${ns}.confirm`)}
          </button>
        </>
      }
    >
      <p style={{ marginBottom: 12, textAlign: kind === 'correct' ? undefined : 'center' }}>{t(`${ns}.lead`)}</p>
      <Summary order={order} money={money} />
      {kind === 'correct' ? (
        <>
          <span className="lbl">{t('correctDialog.to')}</span>
          <div className="reasons" role="radiogroup" aria-label={t('correctDialog.to')}>
            {(['delivered', 'failed', 'cancelled'] as const).filter((s) => s !== order.status).map((s) => (
              <label key={s}>
                <input type="radio" name={`${id}-to`} checked={to === s} onChange={() => { setTo(s); setError(null); }} />
                {t(`badges.${s}`)}
              </label>
            ))}
          </div>
        </>
      ) : (
        <>
          <span className="lbl">{t(`${ns}.reason`)}</span>
          <div className="reasons" role="radiogroup" aria-label={t(`${ns}.reason`)}>
            {[...reasons, null].map((r) => (
              <label key={r?.id ?? 'other'}>
                <input type="radio" name={`${id}-reason`} checked={reason === (r?.id ?? null)} onChange={() => { setReason(r?.id ?? null); setError(null); }} />
                {r ? name(r) : t('other')}
              </label>
            ))}
          </div>
        </>
      )}
      <div className="field">
        <label htmlFor={`${id}-text`}>{kind === 'cancel' ? t(reason === null ? 'cancelDialog.textOther' : 'cancelDialog.text') : t(`${ns}.text`)}</label>
        <textarea id={`${id}-text`} className="ta" maxLength={500} value={text} onChange={(e) => { setText(e.target.value); setError(null); }} />
      </div>
      {kind !== 'correct' && (
        <div className="field">
          <label className="check" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input type="checkbox" checked={postpone} onChange={(e) => setPostpone(e.target.checked)} />
            {t('reschedule')}
          </label>
          {postpone && (
            <>
              <div className="input" style={{ marginTop: 8 }}>
                <input aria-label={t('rescheduleText')} maxLength={120} placeholder={`${t('rescheduleText')} ${t('reschedulePlaceholder')}`} value={proposal} onChange={(e) => setProposal(e.target.value)} />
              </div>
              <span className="help">{t('rescheduleHelp')}</span>
            </>
          )}
        </div>
      )}
      {error && <p className="help err" role="alert">{error}</p>}
    </Dialog>
  );
}

/** Signaler le client d'une commande (liste noire, CDC § 8.3.1) : motif obligatoire, aucune commande bloquée. */
function FlagDialog({ order, money, onClose }: Props) {
  const t = useTranslations('pipeline');
  const tf = useTranslations();
  const router = useRouter();
  const id = useId();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (reason.trim().length < 3) return setError(t('flagDialog.reason'));
    setBusy(true);
    const r = await api('/api/customer-flags', 'POST', { phone: order.phone, reason: reason.trim() });
    setBusy(false);
    if (r.ok || r.code === 'already_flagged') {
      router.refresh();
      return onClose();
    }
    setError(r.code === 'forbidden' ? t('errors.forbidden') : r.code === 'network' ? tf('errors.network') : tf('errors.generic'));
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={t('flagDialog.title')}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>{t('back')}</button>
          <button type="button" className="btn btn-danger" disabled={busy} aria-busy={busy} onClick={submit}>
            {busy ? t('sending') : t('flagDialog.confirm')}
          </button>
        </>
      }
    >
      <p style={{ marginBottom: 12 }}>{t('flagDialog.lead', { phone: displayPhone(order.phone) })}</p>
      <Summary order={order} money={money} />
      <div className="field">
        <label htmlFor={`${id}-reason`}>{t('flagDialog.reason')}</label>
        <textarea id={`${id}-reason`} className="ta" maxLength={200} placeholder={t('flagDialog.placeholder')} value={reason} onChange={(e) => { setReason(e.target.value); setError(null); }} />
      </div>
      {error && <p className="help err" role="alert">{error}</p>}
    </Dialog>
  );
}

/** Contestation du partenaire sur une commande terminée (CDC § 8.7.5), traitée ensuite dans Reversements. */
function DisputeDialog({ order, money, onClose }: Props) {
  const t = useTranslations('pipeline');
  const tf = useTranslations();
  const router = useRouter();
  const id = useId();
  const [claim, setClaim] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit() {
    if (claim.trim().length < 3) return setError(t('disputeDialog.claim'));
    setBusy(true);
    const r = await api('/api/disputes', 'POST', { orderId: order.id, claim: claim.trim() });
    setBusy(false);
    if (!r.ok) return setError(r.code === 'forbidden' ? t('errors.forbidden') : tf('errors.generic'));
    router.refresh();
    onClose();
  }
  return (
    <Dialog
      open
      onClose={onClose}
      title={t('disputeDialog.title')}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>{t('back')}</button>
          <button type="button" className="btn btn-primary" disabled={busy} aria-busy={busy} onClick={submit}>{t('disputeDialog.confirm')}</button>
        </>
      }
    >
      <p style={{ marginBottom: 12 }}>{t('disputeDialog.lead')}</p>
      <Summary order={order} money={money} />
      <div className="field">
        <label htmlFor={`${id}-claim`}>{t('disputeDialog.claim')}</label>
        <textarea id={`${id}-claim`} className="ta" maxLength={500} placeholder={t('disputeDialog.placeholder')} value={claim} onChange={(e) => { setClaim(e.target.value); setError(null); }} />
      </div>
      {error && <p className="help err" role="alert">{error}</p>}
    </Dialog>
  );
}
