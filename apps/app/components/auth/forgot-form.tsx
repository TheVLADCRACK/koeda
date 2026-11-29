'use client';
import { isPasswordAcceptable } from '@koeda/core';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { authClient, toAuthError } from '@/lib/auth-client';
import { Banner, PasswordField, SubmitButton, TextField } from '../form/fields';
import { OtpInput } from '../form/otp';
import { authErrorMessage } from './errors';
import { useTurnstile } from './turnstile';
import { useCountdown } from './use-countdown';

type Step = 1 | 2 | 3 | 4;

/** Une seule page en 4 étapes : e-mail, code, nouveau mot de passe, confirmation (CDC § 7.7). */
export function ForgotForm({ turnstileSiteKey }: { turnstileSiteKey: string | null }) {
  const t = useTranslations();
  const captcha = useTurnstile(turnstileSiteKey);
  const [step, setStep] = useState<Step>(1);
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ tone: 'err' | 'warn' | 'info'; text: string } | null>(null);
  const resend = useCountdown(60);

  async function run(action: () => Promise<{ error: { code?: string; status: number } | null }>, next: Step) {
    if (loading) return;
    setLoading(true);
    setMessage(null);
    const { error } = await action();
    const err = toAuthError(error);
    setLoading(false);
    if (!err) return setStep(next);
    if (err.code === 'INVALID_OTP') setMessage({ tone: 'err', text: t('verify.wrongCode') });
    else if (err.code === 'OTP_EXPIRED' || err.code === 'TOO_MANY_ATTEMPTS') setMessage({ tone: 'warn', text: t('verify.expired') });
    else setMessage(authErrorMessage(err, t));
  }

  const requestCode = async () => {
    const res = await authClient.emailOtp.requestPasswordReset({ email: email.trim() }, { headers: captcha.headers() });
    captcha.reset();
    resend.restart();
    return res;
  };

  const passwordError =
    password && !isPasswordAcceptable(password) ? t('errors.weakPassword') : confirm && confirm !== password ? t('fields.passwordsDiffer') : undefined;

  return (
    <div className="auth-inner">
      <div className="steps" style={{ marginBottom: 18 }} aria-hidden="true">
        {[1, 2, 3, 4].map((n) => (
          <i key={n} className={n < step ? 'done' : n === step ? 'on' : ''} />
        ))}
      </div>
      <div className="step-label">{t('forgot.step', { n: step })}</div>

      {step === 1 && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run(requestCode, 2);
          }}
          noValidate
        >
          <h1 style={{ fontSize: 22 }}>{t('forgot.emailTitle')}</h1>
          <p className="sub">{t('forgot.emailSubtitle')}</p>
          {message && <Banner tone={message.tone}>{message.text}</Banner>}
          <TextField label={t('fields.email')} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          {captcha.element}
          <SubmitButton loading={loading} loadingLabel={t('forgot.emailSubmit')}>
            {t('forgot.emailSubmit')}
          </SubmitButton>
        </form>
      )}

      {step === 2 && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (otp.length !== 6) return;
            void run(() => authClient.emailOtp.checkVerificationOtp({ email: email.trim(), type: 'forget-password', otp }), 3);
          }}
        >
          <h1 style={{ fontSize: 22 }}>{t('forgot.codeTitle')}</h1>
          <p className="sub">{t.rich('forgot.codeSubtitle', { email: email.trim(), b: (c) => <b>{c}</b> })}</p>
          {/* Message neutre : on ne révèle jamais si l'adresse existe. */}
          <Banner tone="info">{t('forgot.neutral')}</Banner>
          {message && <Banner tone={message.tone}>{message.text}</Banner>}
          <OtpInput value={otp} onChange={setOtp} autoFocus />
          <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
            <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={loading || otp.length !== 6}>
              {t('forgot.codeSubmit')}
            </button>
            <button
              type="button"
              className="btn btn-secondary num"
              disabled={resend.left > 0 || loading}
              onClick={() => {
                setOtp('');
                void run(requestCode, 2);
              }}
            >
              {resend.left > 0 ? t('forgot.resendIn', { time: resend.label }) : t('forgot.resend')}
            </button>
          </div>
        </form>
      )}

      {step === 3 && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!isPasswordAcceptable(password) || password !== confirm) return;
            void run(() => authClient.emailOtp.resetPassword({ email: email.trim(), otp, password }), 4);
          }}
          noValidate
        >
          <h1 style={{ fontSize: 22 }}>{t('forgot.passwordTitle')}</h1>
          <p className="sub">{t('forgot.passwordSubtitle')}</p>
          {message && <Banner tone={message.tone}>{message.text}</Banner>}
          <PasswordField
            label={t('fields.newPassword')}
            autoComplete="new-password"
            showStrength
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <PasswordField
            label={t('fields.confirmPassword')}
            autoComplete="new-password"
            value={confirm}
            matchOk={Boolean(confirm) && confirm === password}
            error={confirm && confirm !== password ? passwordError : undefined}
            onChange={(e) => setConfirm(e.target.value)}
          />
          <SubmitButton loading={loading} loadingLabel={t('forgot.passwordSubmit')}>
            {t('forgot.passwordSubmit')}
          </SubmitButton>
        </form>
      )}

      {step === 4 && (
        <>
          <h1 style={{ fontSize: 22, marginBottom: 16 }}>{t('forgot.doneTitle')}</h1>
          <Banner tone="ok">{t('forgot.done')}</Banner>
          <Link className="btn btn-primary btn-block" href="/login">
            {t('forgot.signIn')}
          </Link>
        </>
      )}

      {step !== 4 && (
        <p className="legal" style={{ marginTop: 14 }}>
          <Link className="link" href="/login">
            {t('common.backToLogin')}
          </Link>
        </p>
      )}
    </div>
  );
}
