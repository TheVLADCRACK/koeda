'use client';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { authClient, toAuthError } from '@/lib/auth-client';
import { setPendingEmail } from '@/lib/pending-email';
import { Banner, PasswordField, SubmitButton, TextField } from '../form/fields';
import { authErrorMessage } from './errors';
import { SsoButtons, type Providers } from './sso';
import { useTurnstile } from './turnstile';

/** `partner` : connexion de l'espace partenaire (P-02), par e-mail ou numéro WhatsApp. */
export function LoginForm({ providers, turnstileSiteKey, partner }: { providers: Providers; turnstileSiteKey: string | null; partner?: boolean }) {
  const t = useTranslations();
  const router = useRouter();
  const captcha = useTurnstile(turnstileSiteKey);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<ReturnType<typeof authErrorMessage> | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setMessage(null);
    const byPhone = partner && !email.includes('@');
    const { error } = byPhone
      ? await fetch('/api/p/login', { method: 'POST', headers: { 'content-type': 'application/json', ...captcha.headers() }, body: JSON.stringify({ phone: email, password }) }).then(async (r) =>
          r.ok ? { error: null } : { error: { status: r.status, ...((await r.json().catch(() => ({}))) as object) } },
        )
      : await authClient.signIn.email({ email: email.trim(), password }, { headers: captcha.headers() });
    captcha.reset();
    const err = toAuthError(error as Parameters<typeof toAuthError>[0]);
    if (!err) return router.replace('/');
    if (err.code === 'EMAIL_NOT_VERIFIED' && !byPhone) {
      await authClient.emailOtp.sendVerificationOtp({ email: email.trim(), type: 'email-verification' });
      setPendingEmail(email.trim());
      return router.push('/verify');
    }
    setMessage(authErrorMessage(err, t));
    setLoading(false);
  }

  return (
    <div className="auth-inner">
      <h1>{t(partner ? 'partner.login.title' : 'login.title')}</h1>
      <p className="sub">{t(partner ? 'partner.login.subtitle' : 'login.subtitle')}</p>
      {!partner && <SsoButtons providers={providers} />}
      {message && <Banner tone={message.tone}>{message.text}</Banner>}
      <form onSubmit={submit} noValidate>
        <TextField
          label={t(partner ? 'partner.login.identifier' : 'fields.email')}
          type={partner ? 'text' : 'email'}
          autoComplete={partner ? 'username' : 'email'}
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <PasswordField
          label={t('fields.password')}
          labelExtra={
            <Link className="link" href="/forgot-password" style={{ fontSize: 13 }}>
              {t('login.forgot')}
            </Link>
          }
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {captcha.element}
        <SubmitButton loading={loading} loadingLabel={t('login.submitting')}>
          {t('login.submit')}
        </SubmitButton>
      </form>
      {partner ? (
        <p className="legal" style={{ marginTop: 14 }}>{t('partner.login.noAccess')}</p>
      ) : (
      <p className="legal" style={{ marginTop: 16 }}>
        {t('login.noAccount')}{' '}
        <Link className="link" href="/signup">
          {t('login.createAgency')}
        </Link>{' '}
        · {t('login.trial')}
      </p>
      )}
    </div>
  );
}
