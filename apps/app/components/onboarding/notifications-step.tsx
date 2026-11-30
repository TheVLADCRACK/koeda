'use client';
import { BellRingIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState, useSyncExternalStore } from 'react';
import { askNotificationPermission, getSoundPref, setSoundPref } from '@/lib/notifications';
import { Banner, Checkbox } from '../form/fields';
import { postJson } from './post';
import { OnboardingBack } from './back';

const noop = () => () => {};

/** A-11 : on propose, sans bloquer ; le navigateur seul peut accorder l'autorisation. */
export function NotificationsStep() {
  const t = useTranslations();
  const router = useRouter();
  const storedSound = useSyncExternalStore(noop, getSoundPref, () => true);
  const [sound, setSound] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  async function finish(ask: boolean) {
    if (loading) return;
    setLoading(true);
    setFailed(null);
    setSoundPref(sound ?? storedSound);
    if (ask) await askNotificationPermission();
    const err = await postJson('/api/onboarding/complete', {});
    if (!err) return router.replace('/');
    setFailed(err.code === 'network' ? t('errors.network') : t('errors.generic'));
    setLoading(false);
  }

  return (
    <>
      <h1>{t('onboarding.notifTitle')}</h1>
      <p className="sub">{t('onboarding.notifSubtitle')}</p>
      <div className="ob-body">
        {failed && <Banner tone="err">{failed}</Banner>}
        <div className="lrow" style={{ alignItems: 'flex-start' }} aria-hidden="true">
          <span className="avatar" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
            <HugeiconsIcon icon={BellRingIcon} className="ico" />
          </span>
          <div>
            <b>{t('onboarding.notifSample')}</b>
            <div className="muted num" style={{ fontSize: 13 }}>{t('onboarding.notifSampleLine')}</div>
          </div>
          <span className="muted" style={{ marginLeft: 'auto', fontSize: 12 }}>{t('onboarding.notifNow')}</span>
        </div>
        <div style={{ marginTop: 16 }}>
          <Checkbox checked={sound ?? storedSound} onChange={setSound}>
            {t('onboarding.sound')}
          </Checkbox>
        </div>
      </div>
      <div className="ob-foot">
        <OnboardingBack href="/onboarding/first-order" />
        <button type="button" className="btn btn-ghost later" disabled={loading} onClick={() => finish(false)}>
          {t('onboarding.later')}
        </button>
        <button type="button" className="btn btn-primary next" disabled={loading} aria-busy={loading} onClick={() => finish(true)}>
          {loading ? t('onboarding.saving') : t('onboarding.enable')}
        </button>
      </div>
    </>
  );
}
