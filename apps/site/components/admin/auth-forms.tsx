'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import { codeStep, forgotFinish, forgotStart, passwordStep, resendCode, type AuthState } from '@/app/blog/admin/actions/auth';
import { Turnstile } from '../ui/turnstile';

const Submit = ({ pending, label }: { pending: boolean; label: string }) => (
  <button className="btn btn-primary btn-block" type="submit" disabled={pending}>{pending ? <span className="spin" /> : null}{label}</button>
);
const Msg = ({ s }: { s: AuthState }) => (s.error ? <p className="banner err" role="alert">{s.error}</p> : s.info ? <p className="banner ok" role="status">{s.info}</p> : null);

export function LoginForm({ reset }: { reset: boolean }) {
  const [s, act, pending] = useActionState(passwordStep, reset ? { info: 'Mot de passe modifié. Connectez-vous.' } : {});
  const [show, setShow] = useState(false);
  return (
    <form action={act} className="auth-f">
      <h1>Administration</h1>
      <p className="muted">Connectez-vous avec votre adresse autorisée. Un code vous sera envoyé par e-mail.</p>
      <Msg s={s} />
      <div className="field"><label htmlFor="email">Adresse e-mail</label><input id="email" name="email" type="email" className="input" autoComplete="username" inputMode="email" required autoFocus /></div>
      <div className="field">
        <label htmlFor="password">Mot de passe</label>
        <div className="pw"><input id="password" name="password" type={show ? 'text' : 'password'} className="input" autoComplete="current-password" required minLength={1} />
          <button type="button" className="pw-t" onClick={() => setShow((v) => !v)} aria-pressed={show}>{show ? 'Masquer' : 'Afficher'}</button></div>
      </div>
      {s.needCaptcha && <Turnstile onToken={() => undefined} />}
      <Submit pending={pending} label="Continuer" />
      <Link className="link center" href="/blog/admin/mot-de-passe-oublie">Mot de passe oublié ?</Link>
    </form>
  );
}

export function CodeForm() {
  const [s, act, pending] = useActionState(codeStep, {});
  const [r, setR] = useState<AuthState>({});
  return (
    <form action={act} className="auth-f">
      <h1>Code de vérification</h1>
      <p className="muted">Saisissez le code à 6 chiffres envoyé à votre adresse. Il est valable 10 minutes.</p>
      <Msg s={s.error ? s : r} />
      <div className="field"><label htmlFor="code">Code</label><input id="code" name="code" className="input otp-in num" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required autoFocus /></div>
      <label className="chk"><input type="checkbox" name="nostats" defaultChecked /> Ne pas compter mes visites dans les statistiques</label>
      <Submit pending={pending} label="Se connecter" />
      <button type="button" className="link-btn" onClick={async () => setR(await resendCode())}>Renvoyer le code</button>
    </form>
  );
}

export function ForgotForm() {
  const [s1, act1, p1] = useActionState(forgotStart, {});
  const [s2, act2, p2] = useActionState(forgotFinish, {});
  const [email, setEmail] = useState('');
  if (s1.step !== 'code')
    return (
      <form action={act1} className="auth-f">
        <h1>Mot de passe oublié</h1>
        <p className="muted">Recevez un code par e-mail pour choisir un nouveau mot de passe.</p>
        <Msg s={s1} />
        <div className="field"><label htmlFor="email">Adresse e-mail</label><input id="email" name="email" type="email" className="input" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <Submit pending={p1} label="Recevoir un code" />
        <Link className="link center" href="/blog/admin/connexion">Retour à la connexion</Link>
      </form>
    );
  return (
    <form action={act2} className="auth-f">
      <h1>Nouveau mot de passe</h1>
      <Msg s={s2.error ? s2 : s1} />
      <input type="hidden" name="email" value={email} />
      <div className="field"><label htmlFor="code">Code reçu</label><input id="code" name="code" className="input otp-in num" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required /></div>
      <div className="field"><label htmlFor="password">Nouveau mot de passe</label><input id="password" name="password" type="password" className="input" autoComplete="new-password" minLength={12} required /><span className="help">12 caractères minimum, évitez les mots de passe courants.</span></div>
      <Submit pending={p2} label="Enregistrer" />
    </form>
  );
}
