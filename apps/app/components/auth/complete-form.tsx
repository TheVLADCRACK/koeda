'use client';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { CountryOption } from '@/lib/countries';
import { Banner, SubmitButton } from '../form/fields';
import { ConsentFields, ContactFields, clearChanged, initialContact, validateContact, type ContactErrors } from './contact-fields';

export function CompleteForm({ countries, defaultCountry }: { countries: CountryOption[]; defaultCountry: string }) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [contact, setContact] = useState(initialContact(defaultCountry));
  const [errors, setErrors] = useState<ContactErrors>({});
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  const change = (next: typeof contact) => {
    setErrors((e) => clearChanged(e, contact, next));
    setContact(next);
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    const errs = validateContact(contact, t);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setLoading(true);
    setFailed(false);
    const res = await fetch('/api/account/complete', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...contact, locale }),
    }).catch(() => null);
    if (res?.ok) return router.replace('/');
    setFailed(true);
    setLoading(false);
  }

  return (
    <div className="auth-inner">
      <h1 style={{ fontSize: 20, lineHeight: '28px' }}>{t('complete.title')}</h1>
      <p className="sub" style={{ marginBottom: 16 }}>{t('complete.subtitle')}</p>
      {failed && <Banner tone="err">{t('errors.generic')}</Banner>}
      <form onSubmit={submit} noValidate>
        <ContactFields countries={countries} value={contact} onChange={change} errors={errors} />
        <ConsentFields value={contact} onChange={change} error={errors.acceptTerms} short />
        <div style={{ marginTop: 8 }}>
          <SubmitButton loading={loading} loadingLabel={t('complete.submitting')}>
            {t('complete.submit')}
          </SubmitButton>
        </div>
      </form>
    </div>
  );
}
