'use client';
import { WhatsappIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Banner } from '../form/fields';
import { CopyButton } from '../network/copy-button';
import { api } from '../team/api';

/** Fiche partenaire, côté agence : inviter à l'espace partenaire (lien WhatsApp), retirer l'accès. */
export function PartnerAccessCard({ partnerId, partner, agency, state, canEdit }: { partnerId: string; partner: string; agency: string; state: 'active' | 'invited' | 'none'; canEdit: boolean }) {
  const t = useTranslations('partner.access');
  const tf = useTranslations();
  const router = useRouter();
  const [link, setLink] = useState<{ url: string; whatsapp: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function invite() {
    setBusy(true);
    const r = await api<{ url: string; whatsapp: string }>(`/api/partners/${partnerId}/invite`, 'POST', {});
    setBusy(false);
    if (!r.ok) return setError(tf('errors.generic'));
    setLink(r.data);
    router.refresh();
  }
  async function remove() {
    if (!confirm(t('removeConfirm', { partner }))) return;
    setBusy(true);
    const r = await api(`/api/partners/${partnerId}/access`, 'DELETE');
    setBusy(false);
    if (!r.ok) return setError(tf('errors.generic'));
    setLink(null);
    router.refresh();
  }
  return (
    <section className="card card-b">
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 220 }}>
          <b>{t('title')}</b> <span className={`st ${state === 'active' ? 'ok' : state === 'invited' ? 'warn' : ''}`} style={{ marginLeft: 6 }}>{t(`state.${state}`)}</span>
          <p className="muted" style={{ fontSize: 13, margin: '4px 0 0' }}>{t('help')}</p>
        </div>
        {canEdit && state !== 'active' && <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={invite}>{t(state === 'invited' ? 'resend' : 'invite')}</button>}
        {canEdit && state !== 'none' && <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={remove}>{t('remove')}</button>}
      </div>
      {error && <div style={{ marginTop: 12 }}><Banner tone="err">{error}</Banner></div>}
      {link && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
          <div className="input" style={{ flex: 1, minWidth: 220, background: 'var(--bg-subtle)' }}><input readOnly value={link.url} aria-label={t('title')} onFocus={(e) => e.target.select()} /></div>
          <CopyButton value={link.url} />
          <a className="btn btn-secondary btn-sm" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${link.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(t('message', { agency, url: link.url }))}`}>
            <HugeiconsIcon icon={WhatsappIcon} className="ico" />
            {t('whatsapp')}
          </a>
        </div>
      )}
    </section>
  );
}
