'use client';
import { isPasswordAcceptable } from '@koeda/core';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { authClient, toAuthError } from '@/lib/auth-client';
import { SignOutButton } from '../auth/sign-out';
import { authErrorMessage } from '../auth/errors';
import { PhoneField } from '../form/country';
import { Banner, PasswordField, TextField } from '../form/fields';
import { OtpInput } from '../form/otp';
import { api } from '../team/api';

type Profile = {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  country: string;
  roleLine: string;
  sessionCount: number;
  hasPassword: boolean;
  google: { accountId: string | null } | null;
  apple: { accountId: string | null } | null;
};

/** A-48 : une carte Profil, une carte Connexion et sécurité, bouton de déconnexion. */
export function AccountView({ profile }: { profile: Profile }) {
  const t = useTranslations();
  return (
    <>
      <p className="muted">{t('account.subtitle')}</p>
      <div className="sec">
        <h3>{t('account.profile')}</h3>
        <ProfileHead profile={profile} />
      </div>
      <div className="sec">
        <h3>{t('account.security')}</h3>
        <PasswordRow />
        {profile.google && <OAuthRow provider="google" accountId={profile.google.accountId} canUnlink={profile.hasPassword} />}
        {profile.apple && <OAuthRow provider="apple" accountId={profile.apple.accountId} canUnlink={profile.hasPassword} />}
        <div className="row" style={{ paddingBottom: 0 }}>
          <div className="grow">
            <b style={{ fontWeight: 500 }}>{t('account.devices')}</b>
            <div className="muted" style={{ fontSize: 13 }}>{t('account.deviceCount', { n: profile.sessionCount })}</div>
          </div>
          <Link className="link" href="/settings/sessions">{t('account.seeSessions')}</Link>
        </div>
      </div>
      <SignOutButton danger />
    </>
  );
}

function ProfileHead({ profile }: { profile: Profile }) {
  const t = useTranslations();
  const router = useRouter();
  const [fullName, setFullName] = useState(`${profile.firstName} ${profile.lastName}`.trim());
  const [phone, setPhone] = useState(profile.phone);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const initials = `${profile.firstName[0] ?? ''}${profile.lastName[0] ?? ''}`.toUpperCase();

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    const parts = fullName.trim().split(/\s+/);
    if (parts.length < 2) return setError(t('fields.required'));
    setError('');
    setSaving(true);
    setNotice(null);
    const r = await api('/api/account/profile', 'PUT', { firstName: parts[0], lastName: parts.slice(1).join(' '), phone });
    setSaving(false);
    if (r.ok) {
      setNotice({ tone: 'ok', text: t('account.saved') });
      router.refresh();
    } else if (r.field === 'phone') setNotice({ tone: 'err', text: t('fields.phoneErrors.invalid') });
    else setNotice({ tone: 'err', text: t('errors.generic') });
  }

  return (
    <form onSubmit={save} noValidate>
      {notice && <Banner tone={notice.tone} onClose={() => setNotice(null)}>{notice.text}</Banner>}
      <div className="row" style={{ padding: '0 0 12px' }}>
        <span className="avatar" style={{ width: 48, height: 48, fontSize: 16 }}>{initials}</span>
        <div className="grow">
          <b>{`${profile.firstName} ${profile.lastName}`.trim()}</b>
          <div className="muted" style={{ fontSize: 13 }}>{profile.roleLine}</div>
        </div>
        <button type="submit" className="btn btn-primary btn-sm" disabled={saving} aria-busy={saving}>{t('account.save')}</button>
      </div>
      <div className="row2" style={{ marginBottom: 12 }}>
        <TextField label={t('account.fullName')} autoComplete="name" value={fullName} error={error} onChange={(e) => { setFullName(e.target.value); setError(''); }} />
        <PhoneField label={t('fields.phone')} country={profile.country} value={phone} onChange={setPhone} />
      </div>
      <EmailRow email={profile.email} />
    </form>
  );
}

function EmailRow({ email }: { email: string }) {
  const t = useTranslations();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err' | 'warn'; text: string } | null>(null);

  async function request(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await authClient.emailOtp.requestEmailChange({ newEmail: newEmail.trim() });
    const err = toAuthError(error);
    if (err) return setNotice(authErrorMessage(err, t));
    setNotice(null);
    setSentTo(newEmail.trim());
  }

  async function confirm(e: React.FormEvent) {
    e.preventDefault();
    if (!sentTo || otp.length !== 6) return;
    const { error } = await authClient.emailOtp.changeEmail({ newEmail: sentTo, otp });
    const err = toAuthError(error);
    if (err) return setNotice(err.code === 'INVALID_OTP' ? { tone: 'err', text: t('verify.wrongCode') } : authErrorMessage(err, t));
    setNotice({ tone: 'ok', text: t('account.emailChanged') });
    setOpen(false);
    setSentTo(null);
    setOtp('');
    router.refresh();
  }

  return (
    <div style={{ marginBottom: 0 }}>
      <div className="field" style={{ marginBottom: 0 }}>
        <label>{t('account.email')}</label>
        {/* Champ et bouton sur la même ligne, à la même hauteur (40 px) ; l'aide en dessous. */}
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <div className="input" style={{ flex: 1 }}>
            {email}
            <span className="suf"><span className="st ok">{t('account.verified')}</span></span>
          </div>
          {!open && (
            <button type="button" className="btn btn-secondary" style={{ height: 40, flex: 'none' }} onClick={() => setOpen(true)}>
              {t('account.changeEmail')}
            </button>
          )}
        </div>
        <span className="help">{t('account.changeEmailHelp')}</span>
      </div>
      {(open || notice) && (
        <div style={{ marginTop: 10 }}>
          {notice && <Banner tone={notice.tone} onClose={() => setNotice(null)}>{notice.text}</Banner>}
          {open && !sentTo && (
            <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 240px' }}>
                <TextField label={t('account.newEmail')} type="email" autoComplete="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
              </div>
              <button type="button" className="btn btn-primary" style={{ marginBottom: 16 }} disabled={!newEmail.includes('@')} onClick={request}>
                {t('account.sendCode')}
              </button>
            </div>
          )}
          {open && sentTo && (
            <form onSubmit={confirm} style={{ display: 'grid', gap: 12, justifyItems: 'start' }}>
              <p className="muted">{t.rich('account.emailCodeHelp', { email: sentTo, b: (c) => <b>{c}</b> })}</p>
              <OtpInput value={otp} onChange={setOtp} autoFocus />
              <button type="submit" className="btn btn-primary" disabled={otp.length !== 6}>{t('account.confirmEmail')}</button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

function PasswordRow() {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err' | 'warn'; text: string } | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (saving || !isPasswordAcceptable(next)) return;
    setSaving(true);
    const { error } = await authClient.changePassword({ currentPassword: current, newPassword: next, revokeOtherSessions: true });
    setSaving(false);
    const err = toAuthError(error);
    if (err) return setNotice(err.code === 'INVALID_PASSWORD' ? { tone: 'err', text: t('account.wrongPassword') } : authErrorMessage(err, t));
    setNotice({ tone: 'ok', text: t('account.passwordChanged') });
    setOpen(false);
    setCurrent('');
    setNext('');
  }

  return (
    <>
      <div className="row">
        <div className="grow">
          <b style={{ fontWeight: 500 }}>{t('account.password')}</b>
        </div>
        {!open && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOpen(true)}>{t('account.changePassword')}</button>
        )}
      </div>
      {(open || notice) && (
        <div style={{ padding: '0 0 16px' }}>
          {notice && <Banner tone={notice.tone} onClose={() => setNotice(null)}>{notice.text}</Banner>}
          {open && (
            <form onSubmit={save} noValidate style={{ maxWidth: 380 }}>
              <PasswordField label={t('account.currentPassword')} autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
              <PasswordField label={t('fields.newPassword')} autoComplete="new-password" showStrength value={next} onChange={(e) => setNext(e.target.value)} />
              <p className="help" style={{ marginBottom: 12 }}>{t('account.passwordHelp')}</p>
              <button type="submit" className="btn btn-primary" disabled={saving || !current || !isPasswordAcceptable(next)} aria-busy={saving}>
                {t('account.changePassword')}
              </button>
            </form>
          )}
        </div>
      )}
    </>
  );
}

function OAuthRow({ provider, accountId, canUnlink }: { provider: 'google' | 'apple'; accountId: string | null; canUnlink: boolean }) {
  const t = useTranslations();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function link() {
    setBusy(true);
    const { error: err } = await authClient.linkSocial({ provider, callbackURL: '/settings/account' });
    if (err) { setBusy(false); setError(t('errors.generic')); }
  }

  async function unlink() {
    if (!accountId) return;
    setBusy(true);
    const { error: err } = await authClient.unlinkAccount({ accountId });
    setBusy(false);
    if (err) return setError(t('errors.generic'));
    router.refresh();
  }

  return (
    <div className="row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div className="grow">
          <b style={{ fontWeight: 500 }}>{t(`account.${provider}`)}</b>
          <div className="muted" style={{ fontSize: 13 }}>{t(accountId ? 'account.linked' : 'account.notLinked')}</div>
        </div>
        {accountId ? (
          <button type="button" className="btn btn-ghost btn-sm" disabled={busy || !canUnlink} title={!canUnlink ? t('account.unlinkNeedsPassword') : undefined} onClick={unlink}>
            {t('account.unlink')}
          </button>
        ) : (
          <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={link}>{t('account.link')}</button>
        )}
      </div>
      {error && <p className="help" style={{ color: 'var(--danger-text)' }}>{error}</p>}
    </div>
  );
}
