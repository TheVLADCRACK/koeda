'use client';
import { displayPhone } from '@koeda/core';
import { ArrowRight01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { Operator, Partner } from '@/lib/network-data';
import { Banner } from '../form/fields';
import { PartnerForm } from '../network/partner-form';
import { postJson } from './post';
import { OnboardingBack } from './back';

/** A-09 : étape facultative ; nom, téléphone et numéro de reversement, le reste dans la fiche partenaire. */
export function PartnersStep({ partners, country, operators }: { partners: Partner[]; country: string; operators: Operator[] }) {
  const t = useTranslations();
  const router = useRouter();
  const [formKey, setFormKey] = useState(0);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  async function next() {
    if (loading) return;
    setLoading(true);
    const err = await postJson('/api/onboarding/partners-done', {});
    if (!err) return router.replace('/onboarding/first-order');
    setFailed(true);
    setLoading(false);
  }

  return (
    <>
      <h1>{t('onboarding.partnersTitle')}</h1>
      <p className="sub">{t('onboarding.partnersSubtitle')}</p>
      <div className="ob-body">
        {failed && <Banner tone="err">{t('errors.generic')}</Banner>}
        {partners.map((p) => (
          <div className="lrow" key={p.id}>
            <span className="avatar" style={{ borderRadius: 10 }}>{p.displayName.slice(0, 2).toUpperCase()}</span>
            <div style={{ minWidth: 0, flex: 1 }}>
              <b>{p.displayName}</b>
              <div className="muted num" style={{ fontSize: 13 }}>
                {displayPhone(p.phone)}
                {p.payouts[0] && ` · ${p.payouts[0].operatorName} ${displayPhone(p.payouts[0].number)}`}
              </div>
            </div>
            <HugeiconsIcon icon={Tick02Icon} className="ico" style={{ color: 'var(--success)' }} />
          </div>
        ))}
        <PartnerForm
          key={formKey}
          compact
          country={country}
          operators={operators}
          onSaved={() => {
            setFormKey((k) => k + 1);
            router.refresh();
          }}
        />
      </div>
      <div className="ob-foot">
        <OnboardingBack href="/onboarding/drivers" />
        <button type="button" className="btn btn-ghost later" disabled={loading} onClick={next}>
          {t('onboarding.later')}
        </button>
        <button type="button" className="btn btn-primary next" disabled={loading} aria-busy={loading} onClick={next}>
          {t('onboarding.continue')}
          <HugeiconsIcon icon={ArrowRight01Icon} className="ico" />
        </button>
      </div>
    </>
  );
}
