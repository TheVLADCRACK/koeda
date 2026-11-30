'use client';
import { checkPhone, nationalPhone } from '@koeda/core';
import { Add01Icon, Cancel01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import type { Operator, Partner } from '@/lib/network-data';
import { PhoneField } from '../form/country';
import { Banner, Checkbox, TextField } from '../form/fields';
import { api } from '../team/api';

const TYPES = ['ecommerce', 'restaurant', 'shop', 'pharmacy', 'other'] as const;
type Payout = { operatorCode: string | null; operatorOther: string; number: string; holderName: string };

/**
 * Formulaire partenaire (A-41). `compact` : version de l'onboarding (A-09), nom, téléphone et un numéro de reversement.
 * Le serveur refait tous les contrôles (routes/network.ts).
 */
export function PartnerForm({
  country,
  operators,
  partner,
  compact,
  onSaved,
  onCancel,
}: {
  country: string;
  operators: Operator[];
  partner?: Partner;
  compact?: boolean;
  onSaved: (id: string, name: string) => void;
  onCancel?: () => void;
}) {
  const t = useTranslations();
  const id = useId();
  // Aucun opérateur présélectionné : un mauvais opérateur enverrait l'argent au mauvais endroit.
  const emptyPayout = (): Payout => ({ operatorCode: null, operatorOther: '', number: '', holderName: '' });
  const [form, setForm] = useState({
    displayName: partner?.displayName ?? '',
    type: partner?.type ?? 'ecommerce',
    phone: partner ? nationalPhone(partner.phone) : '',
    whatsappSameAsPhone: partner ? partner.whatsapp === partner.phone : true,
    whatsapp: partner && partner.whatsapp !== partner.phone ? nationalPhone(partner.whatsapp) : '',
    payoutFrequency: partner?.payoutFrequency ?? 'daily',
    notes: partner?.notes ?? '',
    status: partner?.status ?? 'active',
    stockEnabled: partner?.stockEnabled ?? false,
    storageFee: partner?.storage?.fee ?? '',
    storageStartsOn: partner?.storage?.startsOn ?? '',
  });
  const [payouts, setPayouts] = useState<Payout[]>(
    partner?.payouts.length
      ? partner.payouts.map((p) => ({ operatorCode: p.operatorCode, operatorOther: p.operatorOther ?? '', number: nationalPhone(p.number), holderName: p.holderName }))
      : [emptyPayout()],
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (patch: Partial<typeof form>) => {
    setForm((s) => ({ ...s, ...patch }));
    setErrors((e) => {
      const next = { ...e };
      for (const k of Object.keys(patch)) delete next[k];
      return next;
    });
  };
  const setPayout = (i: number, patch: Partial<Payout>) => {
    setPayouts((list) => list.map((p, j) => (j === i ? { ...p, ...patch } : p)));
    setErrors((e) => {
      const next = { ...e };
      for (const k of Object.keys(patch)) delete next[`payouts.${i}.${k === 'operatorCode' || k === 'operatorOther' ? 'operator' : k}`];
      return next;
    });
  };

  function validate() {
    const e: Record<string, string> = {};
    const req = t('fields.required');
    if (!form.displayName.trim()) e.displayName = req;
    const phone = checkPhone(form.phone, country);
    if (!phone.ok) e.phone = t(`fields.phoneErrors.${phone.reason}`);
    if (!form.whatsappSameAsPhone) {
      const wa = checkPhone(form.whatsapp, country);
      if (!wa.ok) e.whatsapp = t(`fields.phoneErrors.${wa.reason}`);
    }
    payouts.forEach((p, i) => {
      const n = checkPhone(p.number, country);
      if (!n.ok) e[`payouts.${i}.number`] = t(`fields.phoneErrors.${n.reason}`);
      if (!p.holderName.trim()) e[`payouts.${i}.holderName`] = req;
      if (operators.length ? !p.operatorCode : !p.operatorOther.trim()) e[`payouts.${i}.operator`] = req;
    });
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (saving || !validate()) return;
    setSaving(true);
    setBanner(null);
    const body = {
      ...form,
      notes: form.notes.trim() || undefined,
      status: partner ? form.status : undefined,
      // Frais de stockage : envoyés seulement avec la gestion du stock ; vides = aucun.
      storageFee: form.stockEnabled ? form.storageFee : partner?.storage ? '0' : undefined,
      storageStartsOn: form.stockEnabled && form.storageStartsOn ? form.storageStartsOn : undefined,
      whatsapp: form.whatsappSameAsPhone ? undefined : form.whatsapp,
      payouts: payouts.map((p) => ({
        operatorCode: operators.length ? p.operatorCode : null,
        operatorOther: operators.length ? null : p.operatorOther.trim(),
        number: p.number,
        holderName: p.holderName,
      })),
    };
    const r = await api<{ id?: string }>(partner ? `/api/partners/${partner.id}` : '/api/partners', partner ? 'PUT' : 'POST', body);
    setSaving(false);
    if (r.ok) return onSaved(partner?.id ?? r.data.id ?? '', form.displayName.trim());
    if (r.code === 'name_taken') setErrors({ displayName: t('partners.nameTaken', { name: form.displayName.trim() }) });
    else if (r.code === 'invalid_phone' && r.field) setErrors({ [r.field]: t('fields.phoneErrors.invalid') });
    else if (r.field) setErrors({ [r.field]: t('fields.required') });
    else setBanner(r.code === 'network' ? t('errors.network') : r.code === 'forbidden' ? t('team.errors.forbidden') : t('errors.generic'));
  }

  const payoutBlock = (p: Payout, i: number) => (
    <div key={i} style={{ display: 'grid', gap: 0 }}>
      {i === 1 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '4px 0 8px' }}>
          <b style={{ fontSize: 13 }}>{t('partners.number')} 2</b>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPayouts((l) => l.slice(0, 1))}>
            <HugeiconsIcon icon={Cancel01Icon} className="ico" />
            {t('partners.removeSecond')}
          </button>
        </div>
      )}
      {operators.length ? (
        <div className="field">
          <span className="lbl" id={`${id}-op-${i}`}>{t('partners.operator')}</span>
          <div className="reasons" style={{ margin: 0 }} role="radiogroup" aria-labelledby={`${id}-op-${i}`}>
            {operators.map((o) => (
              <label key={o.code}>
                <input type="radio" name={`${id}-op-${i}`} checked={p.operatorCode === o.code} onChange={() => setPayout(i, { operatorCode: o.code })} />
                {o.name}
              </label>
            ))}
          </div>
          {errors[`payouts.${i}.operator`] && <span className="help err">{errors[`payouts.${i}.operator`]}</span>}
        </div>
      ) : (
        <TextField
          label={t('partners.operatorOther')}
          value={p.operatorOther}
          maxLength={40}
          error={errors[`payouts.${i}.operator`]}
          onChange={(e) => setPayout(i, { operatorOther: e.target.value })}
        />
      )}
      <PhoneField label={t('partners.number')} country={country} value={p.number} error={errors[`payouts.${i}.number`]} autoComplete="off" onChange={(number) => setPayout(i, { number })} />
      <TextField label={t('partners.holder')} value={p.holderName} maxLength={80} autoComplete="off" error={errors[`payouts.${i}.holderName`]} onChange={(e) => setPayout(i, { holderName: e.target.value })} />
    </div>
  );

  const identity = (
    <>
      <TextField
        label={t('partners.displayName')}
        value={form.displayName}
        maxLength={80}
        autoComplete="off"
        error={errors.displayName}
        help={compact ? undefined : t('partners.displayNameHelp')}
        onChange={(e) => set({ displayName: e.target.value })}
      />
      {!compact && (
        <div className="field">
          <span className="lbl" id={`${id}-type`}>{t('partners.type')}</span>
          <div className="reasons" style={{ margin: 0 }} role="radiogroup" aria-labelledby={`${id}-type`}>
            {TYPES.map((type) => (
              <label key={type}>
                <input type="radio" name={`${id}-type`} checked={form.type === type} onChange={() => set({ type })} />
                {t(`partners.types.${type}`)}
              </label>
            ))}
          </div>
        </div>
      )}
      <PhoneField label={compact ? `${t('partners.phone')} / WhatsApp` : t('partners.phone')} country={country} value={form.phone} error={errors.phone} autoComplete="off" onChange={(phone) => set({ phone })} />
      {!compact && (
        <div style={{ margin: '-8px 0 12px' }}>
          <Checkbox checked={form.whatsappSameAsPhone} onChange={(whatsappSameAsPhone) => set({ whatsappSameAsPhone })}>
            {t('partners.whatsappSame')}
          </Checkbox>
        </div>
      )}
      {!compact && !form.whatsappSameAsPhone && (
        <PhoneField label={t('partners.whatsapp')} country={country} value={form.whatsapp} error={errors.whatsapp} autoComplete="off" onChange={(whatsapp) => set({ whatsapp })} />
      )}
    </>
  );

  if (compact) {
    // Onboarding (A-09) : champs à plat, opérateur en liste à côté du numéro de reversement.
    const p0 = payouts[0]!;
    return (
      <form onSubmit={submit} noValidate>
        {banner && <Banner tone="err">{banner}</Banner>}
        {identity}
        <div className="row2">
          {operators.length ? (
            <div className="field">
              <label htmlFor={`${id}-op`}>{t('onboarding.payoutOperator')}</label>
              <div className={`input${errors['payouts.0.operator'] ? ' err' : ''}`}>
                <select id={`${id}-op`} value={p0.operatorCode ?? ''} onChange={(e) => setPayout(0, { operatorCode: e.target.value || null })}>
                  <option value="" disabled>{t('partners.operator')}</option>
                  {operators.map((o) => (
                    <option key={o.code} value={o.code}>{o.name}</option>
                  ))}
                </select>
              </div>
              {errors['payouts.0.operator'] && <span className="help err">{errors['payouts.0.operator']}</span>}
            </div>
          ) : (
            <TextField label={t('partners.operatorOther')} value={p0.operatorOther} maxLength={40} error={errors['payouts.0.operator']} onChange={(e) => setPayout(0, { operatorOther: e.target.value })} />
          )}
          <PhoneField label={t('onboarding.payoutNumber')} country={country} value={p0.number} error={errors['payouts.0.number']} autoComplete="off" onChange={(number) => setPayout(0, { number })} />
        </div>
        <TextField label={t('partners.holder')} value={p0.holderName} maxLength={80} autoComplete="off" error={errors['payouts.0.holderName']} onChange={(e) => setPayout(0, { holderName: e.target.value })} />
        <button type="submit" className="btn btn-secondary" disabled={saving} aria-busy={saving}>
          <HugeiconsIcon icon={Add01Icon} className="ico" />
          {t('onboarding.addPartner')}
        </button>
      </form>
    );
  }

  const frequency = (
    <div className="field">
      <span className="lbl" id={`${id}-freq`}>{t('partners.frequency')}</span>
      <div className="seg2" role="radiogroup" aria-labelledby={`${id}-freq`} style={{ display: 'flex' }}>
        {(['daily', 'weekly'] as const).map((f) => (
          <label key={f} style={{ flex: 1, justifyContent: 'center' }}>
            <input type="radio" name={`${id}-freq`} checked={form.payoutFrequency === f} onChange={() => set({ payoutFrequency: f })} />
            {t(`partners.frequencies.${f}`)}
          </label>
        ))}
      </div>
      <span className="help">{t('partners.frequencyHelp')}</span>
    </div>
  );
  const notes = (
    <div className="field">
      <label htmlFor={`${id}-notes`}>
        {t('partners.notesLabel')} <span className="muted">{t('partners.notesHint')}</span>
      </label>
      <textarea id={`${id}-notes`} className="ta" style={{ minHeight: 64 }} maxLength={1000} placeholder={t('partners.notesPlaceholder')} value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
    </div>
  );
  const status = partner && (
    <div className="field">
      <span className="lbl" id={`${id}-status`}>{t('partners.statusLabel')}</span>
      <div className="qgrid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }} role="radiogroup" aria-labelledby={`${id}-status`}>
        {(['active', 'suspended', 'archived'] as const).map((st) => (
          <label key={st} className="choice">
            <input type="radio" name={`${id}-status`} checked={form.status === st} onChange={() => set({ status: st })} />
            {t(`partners.statuses.${st}`)}
          </label>
        ))}
      </div>
    </div>
  );
  const buttons = (
    <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
      {onCancel && (
        <button type="button" className="btn btn-secondary" onClick={onCancel}>
          {t('partners.cancel')}
        </button>
      )}
      <button type="submit" className="btn btn-primary" disabled={saving} aria-busy={saving}>
        {t('partners.save')}
      </button>
    </div>
  );
  const payoutSec = (
    <div className="sec">
      <h3>{t('partners.payoutTitle')}</h3>
      <div className="sd">{t('partners.payoutHelp')}</div>
      {payouts.map(payoutBlock)}
      {payouts.length < 2 && (
        <button type="button" className="btn btn-ghost btn-sm" style={{ padding: 0 }} onClick={() => setPayouts((l) => [...l, emptyPayout()])}>
          <HugeiconsIcon icon={Add01Icon} className="ico" />
          {t('partners.addSecond')}
        </button>
      )}
    </div>
  );

  // Nouveau partenaire / Modifier (A-19 bis) : identité et reversement à gauche, stock et habitudes à droite.
  return (
    <form onSubmit={submit} noValidate>
      {banner && <Banner tone="err">{banner}</Banner>}
      <div className="lgrid" style={{ gridTemplateColumns: 'minmax(0, 1.1fr) minmax(0, 1fr)' }}>
        <div>
          <div className="sec"><h3>{t('partners.identity')}</h3>{identity}</div>
          {payoutSec}
        </div>
        <div>
          <div className="sec">
            <h3>{t('partners.stockTitle')}</h3>
            <div className="rowx" style={{ borderTop: '1px solid var(--border)', marginTop: 8 }}>
              <div className="grow">
                <b>{t('partners.stock')}</b>
                <div className="muted">{t('partners.stockHelp')}</div>
              </div>
              <label className="tgl-input">
                <input type="checkbox" role="switch" aria-label={t('partners.stock')} checked={form.stockEnabled} onChange={(e) => set({ stockEnabled: e.target.checked })} />
                <span className={`tgl${form.stockEnabled ? ' on' : ''}`} aria-hidden="true" />
              </label>
            </div>
            {form.stockEnabled && (
              <>
                <div className="field" style={{ marginTop: 8 }}>
                  <label htmlFor={`${id}-fee`}>{t('partners.storageFeeLabel')} <span className="muted">{t('partners.optional')}</span></label>
                  <div className="input">
                    <input id={`${id}-fee`} className="num" inputMode="decimal" value={form.storageFee} onChange={(e) => set({ storageFee: e.target.value.replace(/[^\d\s.,]/g, '') })} />
                    <span className="suf">{t('partners.perMonthSuffix')}</span>
                  </div>
                </div>
                <div className="field" style={{ marginBottom: 0 }}>
                  <label htmlFor={`${id}-start`}>{t('partners.storageStart')}</label>
                  <div className="input">
                    <input id={`${id}-start`} type="date" value={form.storageStartsOn} onChange={(e) => set({ storageStartsOn: e.target.value })} />
                  </div>
                  <span className="help">{t('partners.storageHelp')}</span>
                </div>
              </>
            )}
          </div>
          <div className="sec">
            <h3>{t('partners.habits')}</h3>
            {frequency}
            {notes}
            {status}
          </div>
          {buttons}
        </div>
      </div>
    </form>
  );
}
