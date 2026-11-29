'use client';
import { checkPhone } from '@koeda/core';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import type { CountryOption } from '@/lib/countries';
import { Checkbox } from '../form/fields';
import { CountryField, PhoneField, currencyLabel } from '../form/country';

export type Contact = {
  countryCode: string;
  phone: string;
  whatsapp: string;
  whatsappSameAsPhone: boolean;
  acceptTerms: boolean;
  marketingOptIn: boolean;
};

export const initialContact = (countryCode: string): Contact => ({
  countryCode,
  phone: '',
  whatsapp: '',
  whatsappSameAsPhone: false, // décochée par défaut (décision du 20/11)
  acceptTerms: false,
  marketingOptIn: false,
});

export type ContactErrors = Partial<Record<'phone' | 'whatsapp' | 'acceptTerms', string>>;

/** Retire l'erreur d'un champ dès qu'il est modifié. */
export function clearChanged<E extends Record<string, string | undefined>>(errors: E, prev: object, next: object): E {
  const out = { ...errors };
  for (const key of Object.keys(next) as (keyof typeof next)[]) {
    if (prev[key] !== next[key]) delete out[key as unknown as keyof E];
  }
  if ((prev as Contact).whatsappSameAsPhone !== (next as Contact).whatsappSameAsPhone) delete out['whatsapp' as keyof E];
  return out;
}

/** Contrôle côté navigateur, pour aider ; le serveur refait toujours le contrôle (profile.ts). */
export function validateContact(c: Contact, t: (k: string) => string): ContactErrors {
  const errors: ContactErrors = {};
  const phone = checkPhone(c.phone, c.countryCode);
  if (!phone.ok) errors.phone = t(`fields.phoneErrors.${phone.reason}`);
  if (!c.whatsappSameAsPhone) {
    const wa = checkPhone(c.whatsapp, c.countryCode);
    if (!wa.ok) errors.whatsapp = t(`fields.phoneErrors.${wa.reason}`);
  }
  if (!c.acceptTerms) errors.acceptTerms = t('fields.termsRequired');
  return errors;
}

export function ContactFields({
  countries,
  value,
  onChange,
  errors,
}: {
  countries: CountryOption[];
  value: Contact;
  onChange: (c: Contact) => void;
  errors: ContactErrors;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const set = (patch: Partial<Contact>) => onChange({ ...value, ...patch });
  const currency = countries.find((c) => c.code === value.countryCode)?.currency;
  const fieldError = (name: 'phone' | 'whatsapp') => {
    if (errors[name]) return errors[name];
    if (!touched[name]) return undefined;
    const r = checkPhone(value[name], value.countryCode);
    return r.ok ? undefined : t(`fields.phoneErrors.${r.reason}`);
  };

  return (
    <>
      <CountryField
        countries={countries}
        value={value.countryCode}
        onChange={(countryCode) => set({ countryCode })}
        help={currency ? t('fields.countryHelp', { currency: currencyLabel(currency, locale) }) : undefined}
      />
      <PhoneField
        label={t('fields.phone')}
        country={value.countryCode}
        value={value.phone}
        onChange={(phone) => set({ phone })}
        onBlur={() => setTouched((s) => ({ ...s, phone: true }))}
        error={fieldError('phone')}
      />
      {value.whatsappSameAsPhone ? (
        <div className="field">
          <span className="lbl">{t('fields.whatsapp')}</span>
          <Checkbox checked onChange={(whatsappSameAsPhone) => set({ whatsappSameAsPhone })}>
            {t('fields.whatsappSame')}
          </Checkbox>
        </div>
      ) : (
        <>
          <PhoneField
            label={t('fields.whatsapp')}
            country={value.countryCode}
            value={value.whatsapp}
            onChange={(whatsapp) => set({ whatsapp })}
            onBlur={() => setTouched((s) => ({ ...s, whatsapp: true }))}
            error={fieldError('whatsapp')}
            autoComplete="off"
          />
          <div style={{ margin: '-12px 0 12px' }}>
            <Checkbox checked={false} onChange={(whatsappSameAsPhone) => set({ whatsappSameAsPhone })}>
              {t('fields.whatsappSame')}
            </Checkbox>
          </div>
        </>
      )}
    </>
  );
}

export function ConsentFields({
  value,
  onChange,
  error,
  short,
}: {
  value: Contact;
  onChange: (c: Contact) => void;
  error?: string;
  short?: boolean;
}) {
  const t = useTranslations();
  return (
    <>
      <Checkbox checked={value.acceptTerms} onChange={(acceptTerms) => onChange({ ...value, acceptTerms })}>
        {t.rich(short ? 'fields.acceptTermsShort' : 'fields.acceptTerms', {
          terms: (chunks) => <a className="link" href="#">{chunks}</a>,
          privacy: (chunks) => <a className="link" href="#">{chunks}</a>,
        })}
      </Checkbox>
      {error && <p className="help err" style={{ margin: '-4px 0 8px 28px' }}>{error}</p>}
      <Checkbox checked={value.marketingOptIn} onChange={(marketingOptIn) => onChange({ ...value, marketingOptIn })}>
        {t(short ? 'fields.marketingShort' : 'fields.marketing')}
      </Checkbox>
    </>
  );
}
