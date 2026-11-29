'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { authClient } from '@/lib/auth-client';

/** C-01 puis C-02 : mot de passe, puis code à 6 chiffres reçu par e-mail (10 min, 5 essais). */
export function LoginForm() {
  const router = useRouter();
  const [step, setStep] = useState<'password' | 'code'>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { data, error: err } = await authClient.signIn.email({ email: email.trim(), password });
    if (err) {
      setBusy(false);
      return setError(err.status === 429 ? 'Trop de tentatives. Réessayez dans 30 minutes.' : 'E-mail ou mot de passe incorrect.');
    }
    if (data && 'twoFactorRedirect' in data) {
      await authClient.twoFactor.sendOtp();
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
    setError(err.code === 'TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE' || err.code === 'OTP_HAS_EXPIRED' ? 'Code expiré ou trop d’essais : un nouveau code vient d’être envoyé.' : 'Ce code est incorrect.');
    if (err.code === 'TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE' || err.code === 'OTP_HAS_EXPIRED') await authClient.twoFactor.sendOtp();
  }

  return (
    <div className="auth-inner">
      <h1>{step === 'password' ? 'Console Koeda' : 'Vérifiez votre e-mail'}</h1>
      <p className="sub">{step === 'password' ? 'Connectez-vous avec votre compte administrateur.' : `Un code à 6 chiffres vient d'être envoyé à ${email}. Il est valable 10 minutes.`}</p>
      {error && <div className="banner err" role="alert"><span>{error}</span></div>}
      {step === 'password' ? (
        <form onSubmit={signIn} noValidate>
          <div className="field">
            <label htmlFor="email">Adresse e-mail</label>
            <div className="input"><input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
          </div>
          <div className="field">
            <label htmlFor="password">Mot de passe</label>
            <div className="input"><input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
          </div>
          <button className="btn btn-primary btn-block" disabled={busy || !email || !password}>{busy ? 'Vérification…' : 'Continuer'}</button>
        </form>
      ) : (
        <form onSubmit={verify} noValidate>
          <div className="field">
            <label htmlFor="code">Code reçu</label>
            <div className="input"><input id="code" className="num" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} autoFocus /></div>
          </div>
          <button className="btn btn-primary btn-block" disabled={busy || code.length !== 6}>{busy ? 'Vérification…' : 'Se connecter'}</button>
          <button type="button" className="btn btn-ghost btn-block" style={{ marginTop: 8 }} onClick={() => void authClient.twoFactor.sendOtp()}>Renvoyer le code</button>
        </form>
      )}
    </div>
  );
}
