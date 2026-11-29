'use client';
import { BellRingIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useEffect, useId, useState, useSyncExternalStore } from 'react';
import { play, REMINDER_NOTES } from '../shell/sound';
import { api } from '../team/api';

export type Reminder = { id: string; orderId: string; dueAt: string; number: string; partner: string };

// Petit magasin partagé : la coquille programme les alertes, le panneau d'une commande crée et annule.
let list: Reminder[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const EMPTY: Reminder[] = [];

export async function loadReminders() {
  const r = await api<{ reminders: Reminder[] }>('/api/reminders', 'GET');
  if (r.ok) {
    list = r.data.reminders;
    emit();
  }
}

export async function addReminder(orderId: string, dueAt: Date) {
  const r = await api('/api/reminders', 'POST', { orderId, dueAt: dueAt.toISOString() });
  if (r.ok) await loadReminders();
  return r;
}

export async function closeReminders(ids: string[], done: boolean) {
  list = list.filter((x) => !ids.includes(x.id));
  emit();
  const r = await api('/api/reminders/close', 'POST', { ids, done });
  if (!r.ok) await loadReminders(); // échec : on revient à l'état du serveur
}

export const useReminders = () => useSyncExternalStore(subscribe, () => list, () => EMPTY);

/**
 * Alertes des rappels (CDC § 8.3.8), dans la coquille du back-office : les échéances sont programmées dans le navigateur,
 * aucune tâche serveur. À l'échéance : son, bandeau, et notification du navigateur si l'onglet est en arrière-plan.
 */
export function ReminderAlerts() {
  const t = useTranslations('reminders');
  const reminders = useReminders();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    void loadReminders();
  }, []);

  useEffect(() => {
    // Prochaine échéance pas encore affichée ; une échéance déjà passée se déclenche tout de suite.
    const next = reminders.map((r) => Date.parse(r.dueAt)).filter((at) => at > now);
    if (!next.length) return;
    const wait = Math.max(0, Math.min(Math.min(...next) - Date.now(), 2 ** 31 - 1));
    const id = setTimeout(() => {
      setNow(Date.now());
      play(REMINDER_NOTES);
      const due = reminders.filter((r) => Date.parse(r.dueAt) > now && Date.parse(r.dueAt) <= Date.now() + 1000);
      if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
        for (const r of due) new Notification(t('notifTitle'), { body: `${r.number} · ${r.partner}`, tag: r.id });
      }
    }, wait + 250);
    return () => clearTimeout(id);
  }, [reminders, t, now]);

  const due = reminders.filter((r) => Date.parse(r.dueAt) <= now);
  if (!due.length) return null;
  return (
    <div className="notif-banner" role="alert" style={{ background: 'var(--accent-soft)', color: 'var(--accent)', display: 'grid', gap: 6 }}>
      {due.map((r) => (
        <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <HugeiconsIcon icon={BellRingIcon} className="ico" />
          <b style={{ flex: 1, minWidth: 0 }}>{t('due', { number: r.number, partner: r.partner })}</b>
          <Link className="btn btn-secondary btn-sm" href={`/orders?open=${r.orderId}`}>{t('open')}</Link>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => closeReminders([r.id], true)}>{t('done')}</button>
        </div>
      ))}
    </div>
  );
}

/** « Me rappeler » dans le panneau d'une commande en attente. */
export function ReminderPicker({ orderId }: { orderId: string }) {
  const t = useTranslations('reminders');
  const locale = useLocale();
  const id = useId();
  const mine = useReminders().filter((r) => r.orderId === orderId);
  const [custom, setCustom] = useState(false);
  const [time, setTime] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function set(due: Date) {
    if (busy) return;
    if (due.getTime() - Date.now() < 60_000 || due.getTime() - Date.now() > 24 * 3_600_000) return setError(t('errors.past'));
    setBusy(true);
    const r = await addReminder(orderId, due);
    setBusy(false);
    if (r.ok) {
      setCustom(false);
      setError(null);
    } else setError(t(`errors.${['too_many', 'transition'].includes(r.code) ? (r.code as 'too_many') : 'past'}`));
  }

  function atTime() {
    const [h, m] = time.split(':').map(Number);
    if (h === undefined || m === undefined || Number.isNaN(h)) return setError(t('errors.past'));
    const due = new Date();
    due.setHours(h, m, 0, 0);
    void set(due);
  }

  const fmt = (iso: string) => new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
  return (
    <div className="obj" style={{ marginTop: 16 }}>
      <b style={{ display: 'block', marginBottom: 8 }}>{t('title')}</b>
      {mine.map((r) => (
        <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <span className="num" style={{ flex: 1 }}>{t('scheduled', { time: fmt(r.dueAt) })}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => closeReminders([r.id], false)}>{t('cancel')}</button>
        </div>
      ))}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => set(new Date(Date.now() + 30 * 60_000))}>{t('in30')}</button>
        <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => set(new Date(Date.now() + 60 * 60_000))}>{t('in60')}</button>
        <button type="button" className="btn btn-ghost btn-sm" aria-expanded={custom} onClick={() => setCustom(!custom)}>{t('at')}</button>
      </div>
      {custom && (
        <div style={{ display: 'flex', gap: 6, marginTop: 8, alignItems: 'center' }}>
          <div className="input" style={{ width: 130 }}>
            <input id={`${id}-time`} type="time" aria-label={t('atLabel')} value={time} onChange={(e) => setTime(e.target.value)} />
          </div>
          <button type="button" className="btn btn-primary btn-sm" disabled={busy || !time} onClick={atTime}>{t('set')}</button>
        </div>
      )}
      {error && <p className="help err" role="alert" style={{ marginTop: 6 }}>{error}</p>}
    </div>
  );
}
