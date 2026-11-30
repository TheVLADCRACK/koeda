'use client';
import { isPasswordAcceptable } from '@koeda/core';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { authClient, toAuthError } from '@/lib/auth-client';
import { setPendingEmail } from '@/lib/pending-email';
import type { CountryOption } from '@/lib/countries';
import { Banner, PasswordField, SubmitButton, TextField } from '../form/fields';
import { ConsentFields, ContactFields, clearChanged, initialContact, validateContact, type ContactErrors } from './contact-fields';
import { authErrorMessage } from './errors';
import { SsoButtons, type Providers } from './sso';
import { useTurnstile } from './turnstile';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function SignupForm({
  providers,
  turnstileSiteKey,
  countries,
  defaultCountry,
}: {
  providers: Providers;
  turnstileSiteKey: string | null;
  countries: CountryOption[];
  defaultCountry: string;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const captcha = useTurnstile(turnstileSiteKey);
  const [names, setNames] = useState({ firstName: '', lastName: '', email: '', password: '' });
  const [contact, setContact] = useState(initialContact(defaultCountry));
  const [errors, setErrors] = useState<ContactErrors & Partial<Record<keyof typeof names, string>>>({});
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<ReturnType<typeof authErrorMessage> | null>(null);
  // Lien de parrainage (CDC § 8.16.1) : code gardé 60 jours, lu à la création de l'agence.
  useEffect(() => {
    const ref = new URLSearchParams(location.search).get('ref')?.toUpperCase();
    if (ref && /^[A-Z0-9]{7}$/.test(ref)) document.cookie = `koeda_ref=${ref}; Max-Age=${60 * 86400}; Path=/; SameSite=Lax; ${location.protocol === 'https:' ? 'Secure' : ''}`;
    // Site public : identifiant de visite (aléatoire, sans donnée personnelle) et formule choisie, gardés 7 jours
    // le temps de l'inscription, pour confirmer la conversion au site (docs/site/CONVERSIONS.md).
    const q = new URLSearchParams(location.search);
    const kv = q.get('kv');
    const plan = q.get('plan');
    const secure = location.protocol === 'https:' ? 'Secure' : '';
    if (kv && /^[a-f0-9]{32}$/.test(kv)) document.cookie = `koeda_kv=${kv}; Max-Age=${7 * 86400}; Path=/; SameSite=Lax; ${secure}`;
    if (plan && /^(essentiel|pro|business)$/.test(plan)) document.cookie = `koeda_plan=${plan}; Max-Age=${7 * 86400}; Path=/; SameSite=Lax; ${secure}`;
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    const errs: typeof errors = validateContact(contact, t);
    if (!names.firstName.trim()) errs.firstName = t('fields.required');
    if (!names.lastName.trim()) errs.lastName = t('fields.required');
    if (!EMAIL.test(names.email.trim())) errs.email = t('fields.invalidEmail');
    if (!isPasswordAcceptable(names.password)) errs.password = t('errors.weakPassword');
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setLoading(true);
    setMessage(null);
    const email = names.email.trim();
    const { error } = await authClient.signUp.email(
      {
        name: `${names.firstName} ${names.lastName}`.trim(),
        email,
        password: names.password,
        // Champs Koeda : validés et normalisés côté serveur (auth.ts, profile.ts).
        profile: { firstName: names.firstName, lastName: names.lastName, ...contact, locale },
      } as Parameters<typeof authClient.signUp.email>[0],
      { headers: captcha.headers() },
    );
    captcha.reset();
    const err = toAuthError(error);
    if (!err) {
      setPendingEmail(email);
      return router.push('/verify');
    }
    setMessage(authErrorMessage(err, t));
    setLoading(false);
  }

  const changeContact = (next: typeof contact) => {
    setErrors((e) => clearChanged(e, contact, next));
    setContact(next);
  };
  const name = (key: keyof typeof names) => ({
    value: names[key],
    error: errors[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      setErrors((s) => ({ ...s, [key]: undefined }));
      setNames((s) => ({ ...s, [key]: e.target.value }));
    },
  });

  return (
    <div className="auth-inner" style={{ margin: '12px auto' }}>
      <h1>{t('signup.title')}</h1>
      <p className="sub">{t('signup.subtitle')}</p>
      <SsoButtons providers={providers} compact />
      {message && <Banner tone={message.tone}>{message.text}</Banner>}
      <form onSubmit={submit} noValidate>
        <div className="row2">
          <TextField label={t('fields.firstName')} autoComplete="given-name" {...name('firstName')} />
          <TextField label={t('fields.lastName')} autoComplete="family-name" {...name('lastName')} />
        </div>
        <TextField label={t('fields.email')} type="email" autoComplete="email" {...name('email')} />
        <ContactFields countries={countries} value={contact} onChange={changeContact} errors={errors} />
        <PasswordField
          label={t('fields.password')}
          autoComplete="new-password"
          showStrength
          {...name('password')}
        />
        <ConsentFields value={contact} onChange={changeContact} error={errors.acceptTerms} />
        {captcha.element}
        <div style={{ marginTop: 8 }}>
          <SubmitButton loading={loading} loadingLabel={t('signup.submitting')}>
            {t('signup.submit')}
          </SubmitButton>
        </div>
      </form>
      <p className="legal" style={{ marginTop: 14 }}>
        {t('signup.hasAccount')}{' '}
        <Link className="link" href="/login">
          {t('signup.signIn')}
        </Link>
      </p>
    </div>
  );
}
