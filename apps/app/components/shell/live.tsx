'use client';
import { VolumeOffIcon, WifiDisconnected01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { loadReminders } from '../orders/reminders';
import { AlertBar } from './alert-bar';
import { NEW_ORDER_NOTES, play, unlockSound } from './sound';

/** Message court en bas à droite (confirmation d'une action), depuis n'importe quel écran. */
export const toast = (text: string) => window.dispatchEvent(new CustomEvent('koeda-toast', { detail: text }));

type LiveEvent = { kind: 'order'; id: string; number: string; status: string; event: string; actor: string | null; fromPartner?: boolean };

/**
 * Temps réel du back-office (SSE) : chaque changement de commande de l'agence actualise l'écran ;
 * une commande créée par quelqu'un d'autre joue un son et s'annonce. Connexion perdue : bandeau, puis reprise seule.
 */
export function LiveUpdates({ userId, orderSound = true }: { userId: string; orderSound?: boolean }) {
  const t = useTranslations('live');
  const locale = useLocale();
  const router = useRouter();
  const [lostAt, setLostAt] = useState<Date | null>(null);
  const [showOffline, setShowOffline] = useState(false);
  const [toasts, setToasts] = useState<{ id: string; text: string }[]>([]);
  const [blocked, setBlocked] = useState(false);
  const refresh = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const show = useCallback((text: string) => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((list) => [...list.slice(-2), { id, text }]);
    setTimeout(() => setToasts((list) => list.filter((x) => x.id !== id)), 6000);
  }, []);

  useEffect(() => {
    // Le premier geste sur la page autorise les sons (règle des navigateurs).
    const unlock = () => void unlockSound();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });

    const es = new EventSource('/api/events');
    let lost: Date | null = null;
    let offlineTimer: ReturnType<typeof setTimeout> | undefined;
    es.addEventListener('ready', () => {
      clearTimeout(offlineTimer);
      if (lost) router.refresh(); // rattraper ce qui a changé pendant la coupure
      lost = null;
      setLostAt(null);
      setShowOffline(false);
    });
    const later = () => {
      clearTimeout(refresh.current);
      refresh.current = setTimeout(() => {
        router.refresh();
        void loadReminders();
      }, 300);
    };
    es.addEventListener('money', later); // caisse, relevés, reversements : écran à jour sans recharger
    es.addEventListener('billing', later); // paiement confirmé par KPay : abonnement à jour partout
    es.addEventListener('support', () => {
      window.dispatchEvent(new Event('koeda-support-reply')); // réponse de l'équipe Koeda
      window.dispatchEvent(new Event('koeda-notification'));
    });
    es.addEventListener('order', (msg) => {
      const e = JSON.parse((msg as MessageEvent<string>).data) as LiveEvent;
      later();
      if (e.event === 'created' && e.actor !== userId) {
        window.dispatchEvent(new Event('koeda-notification')); // la cloche se met à jour (commande créée par un autre)
        if (orderSound && !play(NEW_ORDER_NOTES)) setBlocked(true); // préférence « Son » d'A-47
        show(e.number ? t('newOrder', { number: e.number }) : t('newOrderShort'));
      }
    });
    const onToast = (ev: Event) => show((ev as CustomEvent<string>).detail);
    window.addEventListener('koeda-toast', onToast);
    es.onerror = () => {
      if (lost) return;
      lost = new Date();
      setLostAt(lost);
      offlineTimer = setTimeout(() => setShowOffline(true), 5000); // une micro-coupure ne mérite pas de bandeau
    };
    return () => {
      es.close();
      clearTimeout(offlineTimer);
      clearTimeout(refresh.current);
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('koeda-toast', onToast);
    };
  }, [router, t, userId, orderSound, show]);

  const time = lostAt ? new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(lostAt) : '';
  return (
    <>
      {showOffline && lostAt && (
        <div className="notif-banner" role="alert" style={{ background: 'var(--danger-soft)', color: 'var(--danger-text)', display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <HugeiconsIcon icon={WifiDisconnected01Icon} className="ico" />
          <span style={{ flex: 1 }}>{t('offline', { time })}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.location.reload()}>{t('retry')}</button>
        </div>
      )}
      {blocked && (
        <AlertBar
          icon={VolumeOffIcon}
          title={t('soundsOff')}
          text={t('soundsBlocked')}
          action={<button type="button" className="btn btn-primary btn-sm" onClick={async () => setBlocked(!(await unlockSound()))}>{t('enableSounds')}</button>}
        />
      )}
      <div className="toasts" aria-live="polite">
        {toasts.map((x) => (
          <div key={x.id} className="toast">{x.text}</div>
        ))}
      </div>
    </>
  );
}
