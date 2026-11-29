'use client';
import { Add01Icon, Edit02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { Reason } from '@/lib/network-data';
import { api } from '../team/api';

/** Motifs (A-32) : ajouter, renommer, masquer ; jamais supprimer (CDC § 8.1.2). */
export function ReasonsView({ reasons }: { reasons: Reason[] }) {
  const t = useTranslations('reasons');
  return (
    <>
      <p className="muted">{t('subtitle')}</p>
      {(['cancel', 'failure'] as const).map((kind) => (
        <ReasonCard key={kind} kind={kind} reasons={reasons.filter((r) => r.kind === kind)} />
      ))}
      <p className="muted" style={{ fontSize: 13 }}>{t('other')}</p>
    </>
  );
}

function ReasonCard({ kind, reasons }: { kind: 'cancel' | 'failure'; reasons: Reason[] }) {
  const t = useTranslations('reasons');
  const router = useRouter();
  const [label, setLabel] = useState('');
  const [editing, setEditing] = useState<{ id: string; label: string } | null>(null);
  const name = (r: Reason) => r.label ?? t(`defaults.${r.defaultKey}` as never);
  const refresh = () => router.refresh();

  return (
    <section className="card">
      <div className="card-h">
        <div>
          <h2>{t(kind)}</h2>
          <p className="muted" style={{ fontSize: 13 }}>{t(kind === 'cancel' ? 'cancelHelp' : 'failureHelp')}</p>
        </div>
      </div>
      {reasons.map((r) => (
        <div className="row" key={r.id}>
          {editing?.id === r.id ? (
            <form
              className="grow"
              style={{ display: 'flex', gap: 8 }}
              onSubmit={async (e) => {
                e.preventDefault();
                if (!editing.label.trim()) return;
                await api(`/api/reasons/${r.id}`, 'PATCH', { label: editing.label });
                setEditing(null);
                refresh();
              }}
            >
              <div className="input" style={{ flex: 1 }}>
                <input aria-label={t('label')} autoFocus maxLength={60} value={editing.label} onChange={(e) => setEditing({ id: r.id, label: e.target.value })} />
              </div>
              <button type="submit" className="btn btn-primary btn-sm">{t('save')}</button>
            </form>
          ) : (
            <>
              <span className="grow" style={r.hidden ? { color: 'var(--text-muted)', textDecoration: 'line-through' } : undefined}>{name(r)}</span>
              <button type="button" className="menu-btn" title={t('rename')} aria-label={`${t('rename')} ${name(r)}`} onClick={() => setEditing({ id: r.id, label: name(r) })}>
                <HugeiconsIcon icon={Edit02Icon} className="ico" />
              </button>
              <button
                type="button"
                role="switch"
                aria-checked={!r.hidden}
                aria-label={`${t('visible')} : ${name(r)}`}
                className={`tgl${r.hidden ? '' : ' on'}`}
                onClick={async () => {
                  await api(`/api/reasons/${r.id}`, 'PATCH', { hidden: !r.hidden });
                  refresh();
                }}
              />
            </>
          )}
        </div>
      ))}
      <form
        className="row"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!label.trim()) return;
          await api('/api/reasons', 'POST', { kind, label });
          setLabel('');
          refresh();
        }}
      >
        <div className="input grow" style={{ height: 34, minHeight: 34 }}>
          <input aria-label={t('add')} placeholder={t('add')} maxLength={60} value={label} onChange={(e) => setLabel(e.target.value)} />
        </div>
        <button type="submit" className="btn btn-secondary btn-sm" disabled={!label.trim()}>
          <HugeiconsIcon icon={Add01Icon} className="ico" />
          {t('add')}
        </button>
      </form>
    </section>
  );
}
