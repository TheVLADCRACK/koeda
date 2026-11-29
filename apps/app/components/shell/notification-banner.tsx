'use client';
import { Cancel01Icon, NotificationOff01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { askNotificationPermission, dismissBanner, isBannerDismissed, notificationState, subscribeDismiss, subscribePush, type NotificationState } from '@/lib/notifications';
import { AlertBar } from './alert-bar';

const noop = () => () => {};

/**
 * Bandeau tant que les notifications ne sont pas autorisées (décision du porteur du 23/11, remplace le bandeau
 * permanent du CDC § 7.8) : un bouton « Activer » qui ouvre la demande du navigateur, une croix pour le fermer.
 * Accepter, refuser ou fermer masquent le bandeau de la même façon ; fermer ne l'autorise pas.
 */
export function NotificationBanner({ vapidKey }: { vapidKey: string | null }) {
  const t = useTranslations('notifications');
  const initial = useSyncExternalStore(noop, notificationState, () => 'unsupported' as const);
  const dismissed = useSyncExternalStore(subscribeDismiss, isBannerDismissed, () => false);
  const [asked, setAsked] = useState<NotificationState | null>(null);
  const state = asked ?? initial;
  // Permission déjà accordée : abonnement Web Push tenu à jour (sans rien afficher).
  useEffect(() => {
    if (state === 'granted') void subscribePush(vapidKey);
  }, [state, vapidKey]);

  if (state === 'granted' || state === 'unsupported' || state === 'denied' || dismissed) return null;
  const close = (
    <button type="button" className="btn btn-ghost btn-sm" aria-label={t('close')} onClick={dismissBanner}>
      <HugeiconsIcon icon={Cancel01Icon} className="ico" />
    </button>
  );
  if (state === 'ios-install') return <AlertBar icon={NotificationOff01Icon} title={t('iosTitle')} text={t('iosText')} action={close} />;
  return (
    <AlertBar
      icon={NotificationOff01Icon}
      title={t('title')}
      text={t('text')}
      action={
        <div className="alert-bar-actions">
          <button type="button" className="btn btn-primary btn-sm" onClick={async () => setAsked(await askNotificationPermission())}>
            {t('enable')}
          </button>
          {close}
        </div>
      }
    />
  );
}
