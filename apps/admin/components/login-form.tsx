'use client';
import { Alert02Icon, HourglassIcon, Mail01Icon, ViewIcon, ViewOffIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { icon } from '@koeda/ui/illustrations';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { authClient } from '@/lib/auth-client';
import { Svg } from './svg';

const RESEND = 60;

/** C-01 puis C-02 : mot de passe, puis code à 6 chiffres reçu par e-mail (10 min, 5 essais). */
export function LoginForm() {
  const router = useRouter();
  const [step, setStep] = useState<'password' | 'code'>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'err' | 'warn'; text: string } | null>(null);
  const [wait, setWait] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function send() {
    await authClient.twoFactor.sendOtp();
    setWait(RESEND);
  }

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const { data, error: err } = await authClient.signIn.email({ email: email.trim(), password });
    if (err) {
      setBusy(false);
      return setMsg(err.status === 429 ? { tone: 'warn', text: 'Accès bloqué 30 minutes. Les super admins sont prévenus par e-mail.' } : { tone: 'err', text: 'E-mail ou mot de passe incorrect.' });
    }
    if (data && 'twoFactorRedirect' in data) {
      await send();
      setStep('code');
      setBusy(false);
      return;
    }
    router.replace('/'); // shortcut: jamais atteint, le code est exigé pour tous les administrateurs
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    if (code.length !== 6) return;
    setBusy(true);
    const { error: err } = await authClient.twoFactor.verifyOtp({ code });
    if (!err) return router.replace('/');
    setBusy(false);
    setCode('');
    const expired = err.code === 'TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE' || err.code === 'OTP_HAS_EXPIRED';
    setMsg(expired ? { tone: 'warn', text: 'Ce code a expiré. Un nouveau code vous a été envoyé.' } : { tone: 'err', text: 'Ce code est incorrect.' });
    if (expired) await send();
  }

  const banner = msg && (
    <div className={`banner ${msg.tone}`} role="alert">
      <HugeiconsIcon icon={msg.tone === 'err' ? Alert02Icon : HourglassIcon} className="ico ic-in" />
      {msg.text}
    </div>
  );
  if (step === 'code')
    return (
      <form className="cauth-card" onSubmit={verify} noValidate>
        <div className="halo2"><HugeiconsIcon icon={Mail01Icon} className="ico" /></div>
        <h1>Vérifiez votre e-mail</h1>
        <p className="sub">Un code à 6 chiffres vient d&apos;être envoyé à <b>{email}</b>. Il est valable 10 minutes.</p>
        {banner}
        <div className="otp num" style={{ justifyContent: 'center', margin: '6px 0 16px', position: 'relative' }} onClick={() => codeRef.current?.focus()}>
          {Array.from({ length: 6 }, (_, i) => (
            <span key={i} className={i === code.length ? 'cur' : undefined}>{code[i] ?? ''}</span>
          ))}
          <input ref={codeRef} aria-label="Code reçu" inputMode="numeric" autoComplete="one-time-code" autoFocus value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} style={{ position: 'absolute', inset: 0, opacity: 0, width: '100%' }} />
        </div>
        <button className="btn btn-primary btn-block" disabled={busy || code.length !== 6}>{busy ? <><span className="spin" />Vérification…</> : 'Se connecter'}</button>
        <p className="legal" style={{ marginTop: 14 }}>
          Pas reçu ?{' '}
          {wait > 0 ? (
            <>Renvoyer le code dans <span className="num">0:{String(wait).padStart(2, '0')}</span></>
          ) : (
            <button type="button" className="link" style={{ border: 0, background: 'none', padding: 0, font: 'inherit', cursor: 'pointer' }} onClick={() => void send()}>Renvoyer le code</button>
          )}
        </p>
      </form>
    );
  return (
    <form className="cauth-card" onSubmit={signIn} noValidate>
      <div className="halo2 kic"><Svg art={icon} aria-hidden="true" /></div>
      <h1>Console Koeda</h1>
      <p className="sub">Connectez-vous avec votre compte administrateur.</p>
      {banner}
      <div className="field">
        <label htmlFor="email">Adresse e-mail</label>
        <div className="input"><input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
      </div>
      <div className="field">
        <label htmlFor="password">Mot de passe</label>
        <div className="input">
          <input id="password" type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          <button type="button" className="suf" aria-label={show ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} onClick={() => setShow(!show)} style={{ border: 0, background: 'none', padding: 0, cursor: 'pointer', color: 'inherit', display: 'grid' }}>
            <HugeiconsIcon icon={show ? ViewOffIcon : ViewIcon} className="ico" />
          </button>
        </div>
      </div>
      <button className="btn btn-primary btn-block" disabled={busy || !email || !password}>{busy ? <><span className="spin" />Vérification…</> : 'Continuer'}</button>
    </form>
  );
}
