'use client';
import { amountInput, formatMoney } from '@koeda/core';
import { Add01Icon, Cancel01Icon, Delete02Icon, Edit02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { Zone } from '@/lib/network-data';
import { Dialog } from '../form/dialog';
import { Banner } from '../form/fields';
import { api } from '../team/api';

type Money = { currency: string; decimals: number };

/** Zones et tarifs (A-31), facultatives : elles pré-remplissent les frais d'une commande. */
export function ZonesView({ zones, money }: { zones: Zone[]; money: Money }) {
  const t = useTranslations('zones');
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [confirm, setConfirm] = useState<Zone | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <p className="muted">{t('subtitle')}</p>
        {!creating && (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setCreating(true)}>
            <HugeiconsIcon icon={Add01Icon} className="ico" />
            {t('add')}
          </button>
        )}
      </div>
      {error && <Banner tone="err">{error}</Banner>}
      {creating && <ZoneForm money={money} onDone={() => setCreating(false)} />}
      {zones.length === 0 && !creating && (
        <div className="card card-b" style={{ textAlign: 'center', padding: 32 }}>
          <h2 style={{ fontSize: 16, fontWeight: 600 }}>{t('emptyTitle')}</h2>
          <p className="muted" style={{ marginTop: 4 }}>{t('emptyText')}</p>
        </div>
      )}
      {zones.map((z) => (
        <ZoneCard key={z.id} zone={z} money={money} onDelete={() => setConfirm(z)} onError={setError} />
      ))}
      <Dialog
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        title={t('delete')}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setConfirm(null)}>{t('cancel')}</button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={async () => {
                if (confirm) await api(`/api/zones/${confirm.id}`, 'DELETE');
                setConfirm(null);
                router.refresh();
              }}
            >
              {t('delete')}
            </button>
          </>
        }
      >
        <p>{confirm && t('deleteConfirm', { name: confirm.name })}</p>
      </Dialog>
    </>
  );
}

function ZoneForm({ money, zone, onDone }: { money: Money; zone?: Zone; onDone: () => void }) {
  const t = useTranslations('zones');
  const router = useRouter();
  const [name, setName] = useState(zone?.name ?? '');
  const [fee, setFee] = useState(zone ? amountInput(zone.fee, money.decimals) : '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !fee.trim() || saving) return;
    setSaving(true);
    const r = await api(zone ? `/api/zones/${zone.id}` : '/api/zones', zone ? 'PATCH' : 'POST', { name, fee });
    setSaving(false);
    if (r.ok) {
      router.refresh();
      return onDone();
    }
    setError(r.code === 'name_taken' ? t('nameTaken') : r.field === 'fee' ? t('invalidFee') : 'error');
  }

  return (
    <form className="card card-b" onSubmit={save} style={{ display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }}>
      <div className="field" style={{ flex: '1 1 180px', marginBottom: 0 }}>
        <label htmlFor={`zn-${zone?.id ?? 'new'}`}>{t('name')}</label>
        <div className={`input${error === t('nameTaken') ? ' err' : ''}`}>
          <input id={`zn-${zone?.id ?? 'new'}`} autoFocus maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
      </div>
      <div className="field" style={{ flex: '0 1 160px', marginBottom: 0 }}>
        <label htmlFor={`zf-${zone?.id ?? 'new'}`}>{t('fee')}</label>
        <div className={`input${error === t('invalidFee') ? ' err' : ''}`}>
          <input
            id={`zf-${zone?.id ?? 'new'}`}
            className="num"
            inputMode={money.decimals ? 'decimal' : 'numeric'}
            value={fee}
            onChange={(e) => setFee(e.target.value.replace(money.decimals ? /[^\d.,\s]/g : /[^\d\s]/g, ''))}
          />
          <span className="suf">{money.currency}</span>
        </div>
      </div>
      <button type="submit" className="btn btn-primary" disabled={saving}>{t('save')}</button>
      <button type="button" className="btn btn-ghost" onClick={onDone}>{t('cancel')}</button>
      {error && <p className="help err" style={{ flexBasis: '100%' }}>{error === 'error' ? '' : error}</p>}
    </form>
  );
}

function ZoneCard({ zone, money, onDelete, onError }: { zone: Zone; money: Money; onDelete: () => void; onError: (e: string | null) => void }) {
  const t = useTranslations('zones');
  const locale = useLocale();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [place, setPlace] = useState('');

  async function addPlace(e: React.FormEvent) {
    e.preventDefault();
    if (!place.trim()) return;
    const r = await api<{ zone?: string }>(`/api/zones/${zone.id}/places`, 'POST', { place });
    if (r.ok) {
      setPlace('');
      onError(null);
      router.refresh();
    } else if (r.code === 'place_taken') {
      onError(t('placeTaken', { zone: r.data?.zone ?? '' }));
    }
  }

  if (editing) return <ZoneForm money={money} zone={zone} onDone={() => setEditing(false)} />;
  return (
    <section className="card">
      <div className="card-h">
        <div>
          <h2>{zone.name}</h2>
          <p className="muted" style={{ fontSize: 13 }}>{t('places', { count: zone.places.length })}</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <b className="num" style={{ marginRight: 8 }}>{formatMoney(zone.fee, money.currency, money.decimals, locale)}</b>
          <button type="button" className="menu-btn" title={t('edit')} aria-label={`${t('edit')} ${zone.name}`} onClick={() => setEditing(true)}>
            <HugeiconsIcon icon={Edit02Icon} className="ico" />
          </button>
          <button type="button" className="menu-btn" title={t('delete')} aria-label={`${t('delete')} ${zone.name}`} onClick={onDelete}>
            <HugeiconsIcon icon={Delete02Icon} className="ico" />
          </button>
        </div>
      </div>
      <div className="card-b" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        {zone.places.map((p) => (
          <span key={p.id} className="pill2" style={{ gap: 4, paddingRight: 4 }}>
            {p.place}
            <button
              type="button"
              className="menu-btn"
              style={{ width: 20, height: 20 }}
              aria-label={t('removePlace', { place: p.place })}
              onClick={async () => {
                await api(`/api/zone-places/${p.id}`, 'DELETE');
                router.refresh();
              }}
            >
              <HugeiconsIcon icon={Cancel01Icon} size={14} />
            </button>
          </span>
        ))}
        <form onSubmit={addPlace} style={{ display: 'flex', gap: 6 }}>
          <div className="input" style={{ height: 32, minHeight: 32, width: 160 }}>
            <input aria-label={t('placePlaceholder')} placeholder={t('placePlaceholder')} maxLength={80} value={place} onChange={(e) => setPlace(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-secondary btn-sm" style={{ height: 32 }}>
            <HugeiconsIcon icon={Add01Icon} className="ico" />
            {t('addPlace')}
          </button>
        </form>
      </div>
    </section>
  );
}
