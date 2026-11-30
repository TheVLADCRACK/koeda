'use client';
import { isPasswordAcceptable } from '@koeda/core';
import { BellRingIcon, SmartPhone01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { authClient, toAuthError } from '@/lib/auth-client';
import { setPendingEmail } from '@/lib/pending-email';
import { authErrorMessage } from '../auth/errors';
import { useTurnstile } from '../auth/turnstile';
import { Banner, Checkbox, PasswordField, SubmitButton, TextField } from '../form/fields';
import { api } from '../team/api';
import { rememberAgency } from './live';

const noop = () => () => {};
const permission = () => ('Notification' in window ? Notification.permission : 'unsupported');

type InstallEvent = Event & { prompt: () => Promise<void> };

/** Agences, installation et notifications (P-10). */
export function PartnerAgencies({ agencies, current }: { agencies: { id: string; name: string; city: string; open: number; prefix: string }[]; current: string }) {
  const t = useTranslations('partner');
  const router = useRouter();
  const [install, setInstall] = useState<InstallEvent | null>(null);
  const [, bump] = useState(0);
  const perm = useSyncExternalStore(noop, permission, () => 'default');
  useEffect(() => {
    const on = (e: Event) => {
      e.preventDefault();
      setInstall(e as InstallEvent);
    };
    window.addEventListener('beforeinstallprompt', on);
    return () => window.removeEventListener('beforeinstallprompt', on);
  }, []);
  const pick = (id: string) => {
    rememberAgency(id);
    router.push('/p');
    router.refresh();
  };
  return (
    <>
      <div className="pgh"><h1>{t('agencies.title')}</h1></div>
      <div className="stack-16">
        <section className="card">
          {agencies.map((a) => (
            <button key={a.id} type="button" className="sumrow" onClick={() => pick(a.id)} style={{ all: 'unset', display: 'flex', gap: 12, alignItems: 'center', padding: '12px 16px', borderTop: '1px solid var(--border)', cursor: 'pointer', width: '100%', boxSizing: 'border-box' }}>
              <span className="ag-logo" aria-hidden="true">{a.prefix}</span>
              <span style={{ flex: 1 }}><b>{a.name}</b><span className="muted" style={{ display: 'block', fontSize: 13 }}>{t('agencies.line', { city: a.city, n: a.open })}</span></span>
              {a.id === current && <span className="st ok">{t('agencies.current')}</span>}
            </button>
          ))}
        </section>
        <section className="card card-b" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <HugeiconsIcon icon={SmartPhone01Icon} className="ico" />
          <div style={{ flex: 1, minWidth: 200 }}><b>{t('install.long')}</b><p className="muted" style={{ fontSize: 13, margin: 0 }}>{install ? t('install.text') : t('install.manual')}</p></div>
          {install && <button type="button" className="btn btn-primary btn-sm" onClick={() => void install.prompt().then(() => setInstall(null))}>{t('install.button')}</button>}
        </section>
        <section className="card card-b" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <HugeiconsIcon icon={BellRingIcon} className="ico" />
          <div style={{ flex: 1, minWidth: 200 }}><b>{t('notify.title')}</b><p className="muted" style={{ fontSize: 13, margin: 0 }}>{t(perm === 'denied' ? 'notify.blocked' : perm === 'granted' ? 'notify.on' : 'notify.text')}</p></div>
          {perm === 'default' && <button type="button" className="btn btn-primary btn-sm" onClick={() => void Notification.requestPermission().then(() => bump((x) => x + 1))}>{t('notify.button')}</button>}
        </section>
      </div>
    </>
  );
}

/**
 * Invitation (P-01) : sans compte, on crée l'accès (e-mail vérifié par code) ; avec un compte, l'agence s'ajoute.
 * Le jeton reste dans un cookie le temps de la vérification de l'e-mail.
 */
export function PartnerJoin({ token, agency, partner, whatsapp, country, signedIn, turnstileSiteKey }: { token: string; agency: string; partner: string; whatsapp: string; country: string; signedIn: boolean; turnstileSiteKey: string | null }) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const captcha = useTurnstile(turnstileSiteKey);
  const [f, setF] = useState({ firstName: '', lastName: '', email: '', whatsapp, password: '', terms: false });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ tone: 'err' | 'warn' | 'ok' | 'info'; text: string } | null>(null);
  useEffect(() => {
    document.cookie = `koeda_pinv=${encodeURIComponent(token)}; Path=/; Max-Age=${7 * 86400}; SameSite=Lax`;
  }, [token]);
  // (le serveur efface ce cookie une fois l'agence ajoutée)

  async function accept() {
    setLoading(true);
    const r = await api('/api/p/accept', 'POST', { token });
    if (r.ok) return router.replace('/p');
    setLoading(false);
    setMessage({ tone: 'err', text: t.has(`partner.join.e.${r.code}` as never) ? t(`partner.join.e.${r.code}` as never) : t('errors.generic') });
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    if (!f.firstName.trim() || !f.lastName.trim() || !/^\S+@\S+\.\S+$/.test(f.email.trim()) || !f.terms) return setMessage({ tone: 'err', text: t('partner.join.fill') });
    if (!isPasswordAcceptable(f.password)) return setMessage({ tone: 'err', text: t('errors.weakPassword') });
    setLoading(true);
    const email = f.email.trim();
    const { error } = await authClient.signUp.email(
      {
        name: `${f.firstName} ${f.lastName}`.trim(),
        email,
        password: f.password,
        profile: { firstName: f.firstName, lastName: f.lastName, countryCode: country, phone: f.whatsapp, whatsappSameAsPhone: true, acceptTerms: true, marketingOptIn: false, locale },
      } as Parameters<typeof authClient.signUp.email>[0],
      { headers: captcha.headers() },
    );
    captcha.reset();
    const err = toAuthError(error);
    if (!err) {
      setPendingEmail(email);
      return router.push('/verify'); // puis « / » renvoie ici avec la session : l'agence s'ajoute
    }
    setMessage(authErrorMessage(err, t));
    setLoading(false);
  }

  return (
    <div className="auth-inner">
      <span className="pill2 accent">{t('partner.join.from', { agency })}</span>
      <h1 style={{ marginTop: 10 }}>{t('partner.join.title')}</h1>
      <p className="sub">{t('partner.join.subtitle', { partner })}</p>
      {message && <Banner tone={message.tone === 'info' ? 'info' : message.tone}>{message.text}</Banner>}
      {signedIn ? (
        <>
          <Banner tone="info">{t('partner.join.already', { agency })}</Banner>
          <button type="button" className="btn btn-primary btn-block" disabled={loading} onClick={accept}>{t('partner.join.add', { agency })}</button>
        </>
      ) : (
        <form onSubmit={create} noValidate>
          <div className="form2">
            <TextField label={t('fields.firstName')} autoComplete="given-name" value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} />
            <TextField label={t('fields.lastName')} autoComplete="family-name" value={f.lastName} onChange={(e) => setF({ ...f, lastName: e.target.value })} />
          </div>
          <TextField label={t('fields.email')} type="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} help={t('partner.join.emailHelp')} />
          <TextField label={t('partner.join.whatsapp')} inputMode="tel" autoComplete="tel" value={f.whatsapp} onChange={(e) => setF({ ...f, whatsapp: e.target.value })} help={t('partner.join.whatsappHelp')} />
          <PasswordField label={t('partner.join.password')} autoComplete="new-password" showStrength value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
          <Checkbox checked={f.terms} onChange={(v) => setF({ ...f, terms: v })}>{t('partner.join.terms')}</Checkbox>
          {captcha.element}
          <SubmitButton loading={loading} loadingLabel={t('partner.join.creating')}>{t('partner.join.create')}</SubmitButton>
          <p className="legal" style={{ marginTop: 14 }}>
            {t('partner.join.hasAccess')} <Link className="link" href="/p/login">{t('login.submit')}</Link>
          </p>
        </form>
      )}
    </div>
  );
}
