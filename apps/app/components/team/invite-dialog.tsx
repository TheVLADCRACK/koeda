'use client';
import { BUILTIN_TEMPLATES } from '@koeda/core';
import { Copy01Icon, WhatsappIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import type { CustomTemplate } from '@/lib/team-data';
import { PhoneField } from '../form/country';
import { Dialog } from '../form/dialog';
import { Banner, TextField } from '../form/fields';
import { api } from './api';
import { PermissionChecklist, TemplateSelect } from './permissions';

const EMPTY = { firstName: '', lastName: '', email: '', phone: '' };

export function InviteDialog({ open, onClose, country, agencyName, templates, allowed }: { open: boolean; onClose: () => void; country: string; agencyName: string; templates: CustomTemplate[]; allowed: string[] }) {
  const t = useTranslations();
  const router = useRouter();
  const id = useId();
  const [form, setForm] = useState(EMPTY);
  const [role, setRole] = useState('dispatcher');
  const [perms, setPerms] = useState<string[]>([...BUILTIN_TEMPLATES.dispatcher!]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState<{ email: string; url: string } | null>(null);
  const [copied, setCopied] = useState(false);

  function close() {
    setForm(EMPTY);
    setSent(null);
    setErrors({});
    setCopied(false);
    onClose();
  }

  async function submit() {
    if (loading) return;
    const errs: Record<string, string> = {};
    for (const k of ['firstName', 'lastName', 'email', 'phone'] as const) if (!form[k].trim()) errs[k] = t('fields.required');
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setLoading(true);
    const r = await api<{ url: string }>('/api/team/invitations', 'POST', { ...form, roleLabel: role, permissions: perms.filter((p) => allowed.includes(p)) });
    setLoading(false);
    if (r.ok) {
      setSent({ email: form.email.trim(), url: r.data.url });
      router.refresh();
      return;
    }
    const known = ['email_taken', 'already_invited', 'forbidden'].includes(r.code);
    const msg = known ? t(`team.errors.${r.code}` as never) : r.code === 'network' ? t('errors.network') : r.field ? t('fields.phoneErrors.invalid') : t('errors.generic');
    setErrors({ [r.field ?? 'form']: msg });
  }

  const field = (k: keyof typeof EMPTY) => ({
    value: form[k],
    error: errors[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      setForm((s) => ({ ...s, [k]: e.target.value }));
      setErrors((s) => ({ ...s, [k]: '' }));
    },
  });

  return (
    <Dialog
      open={open}
      onClose={close}
      title={t('team.inviteTitle')}
      footer={
        sent ? (
          <button type="button" className="btn btn-primary" onClick={close}>
            {t('team.close')}
          </button>
        ) : (
          <>
            <button type="button" className="btn btn-secondary" onClick={close}>
              {t('team.cancel')}
            </button>
            <button type="button" className="btn btn-primary" disabled={loading} aria-busy={loading} onClick={submit}>
              {t('team.inviteSend')}
            </button>
          </>
        )
      }
    >
      {sent ? (
        <>
          <Banner tone="ok">{t('team.inviteSent', { email: sent.email })}</Banner>
          <div className="field">
            <label htmlFor={`${id}-url`}>{t('team.inviteLink')}</label>
            <div className="input">
              <input id={`${id}-url`} readOnly value={sent.url} onFocus={(e) => e.target.select()} />
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => navigator.clipboard.writeText(sent.url).then(() => setCopied(true), () => setCopied(false))}
            >
              <HugeiconsIcon icon={Copy01Icon} className="ico" />
              {copied ? t('team.copied') : t('team.copy')}
            </button>
            <a
              className="btn btn-secondary"
              target="_blank"
              rel="noopener noreferrer"
              href={`https://wa.me/?text=${encodeURIComponent(t('team.whatsappText', { agency: agencyName, url: sent.url }))}`}
            >
              <HugeiconsIcon icon={WhatsappIcon} className="ico" />
              {t('team.shareWhatsapp')}
            </a>
          </div>
        </>
      ) : (
        <>
          <p className="muted" style={{ marginBottom: 16 }}>{t('team.inviteHelp')}</p>
          {errors.form && <Banner tone="err">{errors.form}</Banner>}
          <div className="row2">
            <TextField label={t('fields.firstName')} autoComplete="off" {...field('firstName')} />
            <TextField label={t('fields.lastName')} autoComplete="off" {...field('lastName')} />
          </div>
          <TextField label={t('fields.email')} type="email" autoComplete="off" {...field('email')} />
          <PhoneField
            label={t('fields.phone')}
            country={country}
            value={form.phone}
            error={errors.phone}
            autoComplete="off"
            onChange={(phone) => {
              setForm((s) => ({ ...s, phone }));
              setErrors((s) => ({ ...s, phone: '' }));
            }}
          />
          <div className="field">
            <label htmlFor={`${id}-role`}>{t('team.template')}</label>
            <TemplateSelect id={`${id}-role`} value={role} custom={templates} onChange={(k, p) => { setRole(k); if (p) setPerms(p); }} />
          </div>
          <PermissionChecklist value={perms} allowed={allowed} onChange={(v) => { setPerms(v); setRole('custom'); }} />
        </>
      )}
    </Dialog>
  );
}
