'use client';
import { isPasswordAcceptable } from '@koeda/core';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Banner, Checkbox, PasswordField, SubmitButton } from '../form/fields';
import { api } from '../team/api';

export function JoinForm({ token, email }: { token: string; email: string }) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [terms, setTerms] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    if (!isPasswordAcceptable(password)) return setError(t('errors.weakPassword'));
    if (!terms) return setError(t('fields.termsRequired'));
    setLoading(true);
    setError(null);
    const r = await api('/api/invitations/accept', 'POST', { token, password, acceptTerms: true, marketingOptIn: marketing, locale });
    if (r.ok) return router.replace('/');
    setLoading(false);
    setError(r.code === 'email_taken' ? t('join.taken') : r.code === 'invalid_invitation' ? t('join.invalidText') : r.code === 'network' ? t('errors.network') : t('errors.generic'));
  }

  return (
    <form onSubmit={submit} noValidate>
      {error && <Banner tone="err">{error}</Banner>}
      <div className="field">
        <span className="lbl">{t('fields.email')}</span>
        <div className="input" style={{ background: 'var(--surface-muted)' }}>{email}</div>
      </div>
      <PasswordField label={t('fields.password')} autoComplete="new-password" showStrength autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
      <Checkbox checked={terms} onChange={setTerms}>
        {t.rich('fields.acceptTerms', { terms: (c) => <a className="link" href="#">{c}</a>, privacy: (c) => <a className="link" href="#">{c}</a> })}
      </Checkbox>
      <Checkbox checked={marketing} onChange={setMarketing}>
        {t('fields.marketing')}
      </Checkbox>
      <div style={{ marginTop: 8 }}>
        <SubmitButton loading={loading} loadingLabel={t('join.submitting')}>
          {t('join.submit')}
        </SubmitButton>
      </div>
    </form>
  );
}
