'use client';
import { useTranslations } from 'next-intl';
import { useState, useSyncExternalStore } from 'react';
import { askNotificationPermission, notificationState, subscribePush, unsubscribePush } from '@/lib/notifications';
import { Banner } from '../form/fields';
import { api } from '../team/api';

type Prefs = Record<string, { sound?: boolean; browser?: boolean; email?: boolean }>;
const ROWS = ['partner_order', 'order_waiting', 'reminder_due', 'cash_gap', 'support_reply', 'subscription'] as const;
// Canaux qui existent pour chaque événement (maquette A-47) ; « — » ailleurs.
const CHANNELS: Record<(typeof ROWS)[number], ('sound' | 'browser' | 'email')[]> = {
  partner_order: ['sound', 'browser'],
  order_waiting: ['sound', 'browser'],
  reminder_due: ['sound', 'browser'],
  cash_gap: ['sound', 'browser'],
  support_reply: ['sound', 'browser', 'email'],
  subscription: ['browser', 'email'],
};
const noop = () => () => {};

/** Paramètres › Notifications (A-47) : notifications du navigateur sur cet appareil et canaux par événement. */
export function NotificationSettings({ prefs: initial, vapidKey }: { prefs: Prefs; vapidKey: string | null }) {
  const t = useTranslations('notifCenter.settings');
  const base = useSyncExternalStore(noop, notificationState, () => 'unsupported' as const);
  const [state, setState] = useState<string | null>(null);
  const [prefs, setPrefs] = useState(initial);
  const [saved, setSaved] = useState<boolean | null>(null);
  const current = state ?? base;
  const pill = current === 'granted' ? { tone: 'ok', label: t('onShort') } : current === 'denied' ? { tone: 'err', label: t('blockedShort') } : null;

  async function toggle(on: boolean) {
    if (on) {
      const p = await askNotificationPermission();
      if (p === 'granted') await subscribePush(vapidKey);
      setState(p);
    } else {
      await unsubscribePush();
      setState('off');
    }
  }
  async function set(row: string, ch: 'sound' | 'browser' | 'email', value: boolean) {
    const next = { ...prefs, [row]: { ...prefs[row], [ch]: value } };
    setPrefs(next);
    const r = await api('/api/notifications/prefs', 'PUT', { prefs: next });
    setSaved(r.ok);
  }

  return (
    <>
      <div className="sec">
        <div className="row" style={{ padding: 0 }}>
          <div className="grow">
            <b style={{ fontWeight: 500 }}>{t('browser')}</b>
            <div className="muted" style={{ fontSize: 13 }}>
              {current === 'granted' ? t('on') : current === 'denied' ? t('blocked') : current === 'unsupported' || current === 'ios-install' ? t('unsupported') : t('off')}
            </div>
          </div>
          {pill && <span className={`st ${pill.tone}`}>{pill.label}</span>}
          {current === 'granted' ? (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => void toggle(false)}>{t('disable')}</button>
          ) : current === 'default' || current === 'off' ? (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => void toggle(true)}>{t('enable')}</button>
          ) : null}
        </div>
      </div>
      <div className="card" style={{ overflowX: 'auto' }}>
        {saved !== null && <div style={{ padding: '12px 16px 0' }}><Banner tone={saved ? 'ok' : 'err'} onClose={() => setSaved(null)}>{saved ? t('saved') : t('error')}</Banner></div>}
        <table className="tbl">
          <thead>
            <tr><th>{t('event')}</th><th className="r">{t('sound')}</th><th className="r">{t('browserCol')}</th><th className="r">{t('email')}</th></tr>
          </thead>
          <tbody>
            {ROWS.map((row) => (
              <tr key={row}>
                <td>{t(`rows.${row}`)}</td>
                {(['sound', 'browser', 'email'] as const).map((ch) => (
                  <td key={ch} className="r">
                    {CHANNELS[row].includes(ch) ? (
                      <button
                        type="button"
                        role="switch"
                        aria-checked={prefs[row]?.[ch] !== false}
                        aria-label={`${t(`rows.${row}`)} · ${t(ch === 'browser' ? 'browserCol' : ch)}`}
                        className={`tgl${prefs[row]?.[ch] !== false ? ' on' : ''}`}
                        onClick={() => void set(row, ch, prefs[row]?.[ch] === false)}
                      />
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted" style={{ fontSize: 12, padding: '0 16px 12px' }}>{t('emailSoon')} {t('ownerNote')}</p>
      </div>
    </>
  );
}
