'use client';
import { ArrowDown01Icon, Edit02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Dialog } from '../form/dialog';
import { Flag } from '../form/country';
import { Banner, TextField } from '../form/fields';
import { api } from '../team/api';

type Agency = {
  name: string;
  city: string;
  countryCode: string;
  currencyCode: string;
  timezone: string;
  orderPrefix: string;
  deliveryHourStart: number;
  deliveryHourEnd: number;
  statementReminderHour: number;
  waitAlertMinutes: number;
  orderSoundEnabled: boolean;
};

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const END_HOURS = Array.from({ length: 24 }, (_, i) => i + 1);
const WAITS = [10, 15, 20, 30, 45, 60, 90, 120];

/** Paramètres › Général (A-30) : identité de l'agence, plages horaires et son, langue. */
export function GeneralView({ agency }: { agency: Agency }) {
  const t = useTranslations('general');
  const router = useRouter();
  const locale = useLocale();
  const [a, setA] = useState(agency);
  const [editOpen, setEditOpen] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  async function patch(data: Partial<Agency>) {
    setA((s) => ({ ...s, ...data }));
    const r = await api('/api/agency', 'PATCH', data);
    setNotice({ tone: r.ok ? 'ok' : 'err', text: r.ok ? t('saved') : t('error') });
  }

  function setLocale(l: string) {
    document.cookie = `NEXT_LOCALE=${l}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }

  return (
    <>
      {notice && <Banner tone={notice.tone} onClose={() => setNotice(null)}>{notice.text}</Banner>}
      <div className="sec">
        <h3>{t('agency')}</h3>
        <div className="sd">{t('agencyHelp')}</div>
        <div className="row" style={{ padding: 0 }}>
          <span className="ag-logo" style={{ width: 44, height: 44 }} aria-hidden="true">{a.orderPrefix}</span>
          <div className="grow">
            <b>{a.name}</b>
            <div className="muted">{a.city}</div>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditOpen(true)}>
            <HugeiconsIcon icon={Edit02Icon} className="ico" />
            {t('edit')}
          </button>
        </div>
      </div>

      <div className="sec">
        <h3>{t('orders')}</h3>
        <div className="sd">{t('ordersHelp')}</div>
        <div className="row">
          <div className="grow">
            {t('deliveryHours')}
            <div className="muted">{t('deliveryHoursHelp')}</div>
          </div>
          <HourChip value={a.deliveryHourStart} options={HOURS} onChange={(v) => patch({ deliveryHourStart: v })} />
          <span className="muted">–</span>
          <HourChip value={a.deliveryHourEnd} options={END_HOURS} onChange={(v) => patch({ deliveryHourEnd: v })} />
        </div>
        <div className="row">
          <div className="grow">{t('reminderHour')}</div>
          <HourChip value={a.statementReminderHour} options={HOURS} onChange={(v) => patch({ statementReminderHour: v })} />
        </div>
        <div className="row">
          <div className="grow">{t('waitAlert')}</div>
          <span className="chip">
            <select value={a.waitAlertMinutes} onChange={(e) => void patch({ waitAlertMinutes: Number(e.target.value) })}>
              {WAITS.map((m) => <option key={m} value={m}>{t('minutes', { n: m })}</option>)}
            </select>
            <HugeiconsIcon icon={ArrowDown01Icon} className="ico" />
          </span>
        </div>
        <div className="row">
          <div className="grow">{t('orderPrefix')}</div>
          <PrefixField value={a.orderPrefix} onSave={(v) => patch({ orderPrefix: v })} />
        </div>
        <div className="row" style={{ paddingBottom: 0 }}>
          <div className="grow">
            {t('sound')}
            <div className="muted">{t('soundHelp')}</div>
          </div>
          <button type="button" role="switch" aria-checked={a.orderSoundEnabled} aria-label={t('sound')} className={`tgl${a.orderSoundEnabled ? ' on' : ''}`} onClick={() => patch({ orderSoundEnabled: !a.orderSoundEnabled })} />
        </div>
      </div>

      <div className="sec">
        <h3>{t('language')}</h3>
        <div className="sd">{t('languageHelp')}</div>
        <div className="reasons" style={{ margin: 0 }}>
          <label>
            <input type="radio" name="general-locale" checked={locale === 'fr'} onChange={() => setLocale('fr')} />
            <Flag code="FR" /> Français
          </label>
          <label>
            <input type="radio" name="general-locale" checked={locale === 'en'} onChange={() => setLocale('en')} />
            <Flag code="GB" /> English
          </label>
        </div>
      </div>

      <EditAgencyDialog open={editOpen} onClose={() => setEditOpen(false)} name={a.name} city={a.city} onSaved={(d) => { patch(d); setEditOpen(false); }} />
    </>
  );
}

function HourChip({ value, options, onChange }: { value: number; options: number[]; onChange: (v: number) => void }) {
  const t = useTranslations('general');
  return (
    <span className="chip">
      <select value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {options.map((h) => <option key={h} value={h}>{t('hour', { n: h })}</option>)}
      </select>
      <HugeiconsIcon icon={ArrowDown01Icon} className="ico" />
    </span>
  );
}

function PrefixField({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(value);
  return (
    <input
      className="input num"
      style={{ width: 90, textAlign: 'center', textTransform: 'uppercase' }}
      value={v}
      maxLength={4}
      onChange={(e) => setV(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
      onBlur={() => v && v !== value && onSave(v)}
    />
  );
}

function EditAgencyDialog({ open, onClose, name, city, onSaved }: { open: boolean; onClose: () => void; name: string; city: string; onSaved: (d: { name: string; city: string }) => void }) {
  const t = useTranslations('general');
  const [form, setForm] = useState({ name, city });
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('edit')}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>{t('cancel')}</button>
          <button type="button" className="btn btn-primary" disabled={!form.name.trim() || !form.city.trim()} onClick={() => onSaved(form)}>{t('save')}</button>
        </>
      }
    >
      <TextField label={t('agencyName')} value={form.name} onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))} />
      <TextField label={t('agencyCity')} value={form.city} onChange={(e) => setForm((s) => ({ ...s, city: e.target.value }))} />
    </Dialog>
  );
}
