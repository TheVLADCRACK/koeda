'use client';
import { checkPhone, displayPhone } from '@koeda/core';
import { Add01Icon, ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { Driver } from '@/lib/network-data';
import { PhoneField } from '../form/country';
import { Banner, TextField } from '../form/fields';
import { CodeBlock, type Issued } from '../network/drivers-view';
import { api } from '../team/api';
import { postJson } from './post';

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');

/** A-08 : étape facultative ; chaque livreur ajouté reçoit aussitôt son code à 6 chiffres. */
export function DriversStep({ drivers, country, agency }: { drivers: Driver[]; country: string; agency: string }) {
  const t = useTranslations();
  const router = useRouter();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [errors, setErrors] = useState<{ name?: string; phone?: string }>({});
  const [issued, setIssued] = useState<Issued | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  async function add() {
    const e: typeof errors = {};
    if (!name.trim()) e.name = t('fields.required');
    const p = checkPhone(phone, country);
    if (!p.ok) e.phone = t(`fields.phoneErrors.${p.reason}`);
    setErrors(e);
    if (e.name || e.phone || busy || !p.ok) return;
    setBusy(true);
    setFailed(null);
    const r = await api<{ code?: string }>('/api/drivers', 'POST', { name, phone });
    setBusy(false);
    if (!r.ok) return r.code === 'phone_taken' ? setErrors({ phone: t('drivers.phoneTaken') }) : setFailed(t('errors.generic'));
    if (r.data.code) setIssued({ name: name.trim(), phone: p.e164, code: r.data.code });
    setName('');
    setPhone('');
    router.refresh();
  }

  async function next() {
    if (busy) return;
    setBusy(true);
    const err = await postJson('/api/onboarding/drivers-done', {});
    if (!err) return router.replace('/onboarding/partners');
    setFailed(t('errors.generic'));
    setBusy(false);
  }

  const others = drivers.filter((d) => !issued || d.phone !== issued.phone);
  return (
    <>
      <h1>{t('onboarding.driversTitle')}</h1>
      <p className="sub">{t('onboarding.driversSubtitle')}</p>
      <div className="ob-body">
        {failed && <Banner tone="err">{failed}</Banner>}
        {issued && (
          <div style={{ marginBottom: 12 }}>
            <CodeBlock
              issued={issued}
              agency={agency}
              head={
                <div className="cc-head" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  <span className="avatar">{initials(issued.name)}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <b>{issued.name}</b>
                    <div className="muted num" style={{ fontSize: 13 }}>{displayPhone(issued.phone)}</div>
                  </div>
                  <span className="st warn">{t('drivers.statuses.pending')}</span>
                </div>
              }
            />
          </div>
        )}
        {others.map((d) => (
          <div className="lrow" key={d.id}>
            <span className="avatar">{initials(d.name)}</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <b>{d.name}</b>
              <div className="muted num" style={{ fontSize: 13 }}>{displayPhone(d.phone)}</div>
            </div>
            <span className={`st${d.status === 'active' ? ' ok' : ' warn'}`}>{t(`drivers.statuses.${d.status}` as never)}</span>
          </div>
        ))}
        <div className="row2" style={{ marginTop: 18 }}>
          <TextField label={t('onboarding.driverName')} placeholder={t('onboarding.driverNamePh')} maxLength={80} autoComplete="off" value={name} error={errors.name} onChange={(e) => setName(e.target.value)} />
          <PhoneField label={t('fields.phone')} country={country} value={phone} error={errors.phone} autoComplete="off" onChange={setPhone} />
        </div>
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={add}>
          <HugeiconsIcon icon={Add01Icon} className="ico" />
          {t('onboarding.addDriver')}
        </button>
      </div>
      <div className="ob-foot">
        <button type="button" className="btn btn-ghost later" disabled={busy} onClick={next}>{t('onboarding.later')}</button>
        <button type="button" className="btn btn-primary next" disabled={busy} aria-busy={busy} onClick={next}>
          {t('onboarding.continue')}
          <HugeiconsIcon icon={ArrowRight01Icon} className="ico" />
        </button>
      </div>
    </>
  );
}
