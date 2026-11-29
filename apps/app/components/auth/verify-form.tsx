'use client';
import { mail } from '@koeda/ui/illustrations';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { authClient, toAuthError } from '@/lib/auth-client';
import { getPendingEmail } from '@/lib/pending-email';
import { Banner, SubmitButton } from '../form/fields';
import { OtpInput } from '../form/otp';
import { Svg } from '../svg';
import { authErrorMessage } from './errors';
import { useCountdown } from './use-countdown';

const noop = () => () => {};

export function VerifyForm() {
  const t = useTranslations();
  const router = useRouter();
  // Lue côté navigateur seulement (vide au rendu serveur).
  const email = useSyncExternalStore(noop, () => getPendingEmail() ?? '', () => '');
  useEffect(() => {
    if (!getPendingEmail()) router.replace('/signup');
  }, [router]);
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [state, setState] = useState<{ tone: 'err' | 'warn' | 'ok'; text: string; expired?: boolean } | null>(null);
  const resend = useCountdown(60);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (loading || otp.length !== 6 || !email) return;
    setLoading(true);
    const { error } = await authClient.emailOtp.verifyEmail({ email, otp });
    const err = toAuthError(error);
    if (!err) return router.replace('/'); // session ouverte après vérification
    if (err.code === 'INVALID_OTP') setState({ tone: 'err', text: t('verify.wrongCode') });
    else if (err.code === 'OTP_EXPIRED' || err.code === 'TOO_MANY_ATTEMPTS') {
      setState({ tone: 'warn', text: t('verify.expired'), expired: true });
    } else setState(authErrorMessage(err, t));
    setOtp('');
    setLoading(false);
  }

  async function sendAgain() {
    resend.restart();
    setOtp('');
    const { error } = await authClient.emailOtp.sendVerificationOtp({ email, type: 'email-verification' });
    const err = toAuthError(error);
    setState(err ? authErrorMessage(err, t) : { tone: 'ok', text: t('verify.resent') });
  }

  return (
    <div className="auth-inner" style={{ textAlign: 'center' }}>
      <Svg art={mail} aria-hidden="true" style={{ width: 112, height: 112, display: 'block', margin: '0 auto 6px' }} />
      <h1 style={{ fontSize: 22 }}>{t('verify.title')}</h1>
      <p className="sub">{t.rich('verify.subtitle', { email, b: (c) => <b>{c}</b> })}</p>
      {state && (
        <Banner tone={state.tone}>
          {state.text}{' '}
          {state.expired && resend.left <= 0 && (
            <button type="button" className="link" style={{ border: 0, background: 'none', padding: 0, cursor: 'pointer' }} onClick={sendAgain}>
              {t('verify.newCode')}
            </button>
          )}
        </Banner>
      )}
      <form onSubmit={submit}>
        <OtpInput value={otp} onChange={setOtp} autoFocus />
        <p className="muted" style={{ fontSize: 13, margin: '14px 0 6px' }}>{t('verify.pasteHint')}</p>
        <SubmitButton loading={loading} loadingLabel={t('verify.submitting')}>
          {t('verify.submit')}
        </SubmitButton>
      </form>
      <p className="muted num" style={{ fontSize: 13, marginTop: 14 }}>
        {resend.left > 0 ? (
          t('verify.resendIn', { time: resend.label })
        ) : (
          <button type="button" className="link" style={{ border: 0, background: 'none', padding: 0, cursor: 'pointer' }} onClick={sendAgain}>
            {t('verify.resend')}
          </button>
        )}{' '}
        ·{' '}
        <Link className="link" href="/signup">
          {t('verify.changeEmail')}
        </Link>
      </p>
    </div>
  );
}
