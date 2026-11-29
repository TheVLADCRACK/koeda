'use client';
import { AGENCY_NAME_MAX, CITY_NAME_MAX, orderPrefix } from '@koeda/core';
import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { Banner, TextField } from '../form/fields';
import { postJson } from './post';

export function AgencyForm({ country, cities, timezones }: { country: string; cities: string[]; timezones: string[] }) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const id = useId();
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [timezone, setTimezone] = useState(timezones[0] ?? '');
  const [errors, setErrors] = useState<{ name?: string; city?: string }>({});
  const [failed, setFailed] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const countryName = new Intl.DisplayNames([locale], { type: 'region' }).of(country) ?? country;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    const errs = { name: name.trim() ? undefined : t('fields.required'), city: city.trim() ? undefined : t('fields.required') };
    setErrors(errs);
    if (errs.name || errs.city) return;
    setLoading(true);
    setFailed(null);
    const err = await postJson('/api/onboarding/agency', { name, city, timezone });
    if (!err) return router.replace('/onboarding/questions');
    setFailed(err.code === 'network' ? t('errors.network') : t('errors.generic'));
    setLoading(false);
  }

  return (
    <form onSubmit={submit} noValidate style={{ display: 'contents' }}>
      <h1>{t('onboarding.agencyTitle')}</h1>
      <p className="sub">{t('onboarding.agencySubtitle')}</p>
      <div className="ob-body">
        {failed && <Banner tone="err">{failed}</Banner>}
        <TextField
          label={t('onboarding.agencyName')}
          autoFocus
          maxLength={AGENCY_NAME_MAX}
          autoComplete="organization"
          value={name}
          error={errors.name}
          onChange={(e) => {
            setName(e.target.value);
            setErrors((s) => ({ ...s, name: undefined }));
          }}
          help={name.trim() ? t.rich('onboarding.prefixHelp', { prefix: orderPrefix(name), b: (c) => <b className="num">{c}</b> }) : undefined}
        />
        <TextField
          label={t('onboarding.city')}
          list={`${id}-cities`}
          maxLength={CITY_NAME_MAX}
          autoComplete="off"
          value={city}
          error={errors.city}
          onChange={(e) => {
            setCity(e.target.value);
            setErrors((s) => ({ ...s, city: undefined }));
          }}
          help={t('onboarding.cityHelp', { country: countryName })}
        />
        <datalist id={`${id}-cities`}>
          {cities.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        {timezones.length > 1 && (
          <div className="field">
            <label htmlFor={`${id}-tz`}>{t('onboarding.timezone')}</label>
            <div className="input">
              <select id={`${id}-tz`} value={timezone} onChange={(e) => setTimezone(e.target.value)}>
                {timezones.map((z) => (
                  <option key={z} value={z}>
                    {z.split('/').pop()?.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </div>
            <span className="help">{t('onboarding.timezoneHelp')}</span>
          </div>
        )}
      </div>
      <div className="ob-foot">
        <button type="submit" className="btn btn-primary next" disabled={loading} aria-busy={loading}>
          {loading ? t('onboarding.saving') : t('onboarding.continue')}
          {!loading && <HugeiconsIcon icon={ArrowRight01Icon} className="ico" />}
        </button>
      </div>
    </form>
  );
}
