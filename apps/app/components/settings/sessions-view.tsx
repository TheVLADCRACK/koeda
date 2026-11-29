'use client';
import { describeDevice } from '@koeda/core';
import { ComputerIcon, Logout01Icon, SmartPhone01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { relativeTime } from '@/lib/format';
import type { SessionRow } from '@/lib/team-data';
import { Banner } from '../form/fields';
import { api } from '../team/api';

export function SessionsView({ mine, team, isOwner }: { mine: SessionRow[]; team: SessionRow[]; isOwner: boolean }) {
  const t = useTranslations('sessions');
  const tErr = useTranslations('errors');
  const locale = useLocale();
  const router = useRouter();
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function run(key: string, url: string, okText?: string) {
    setBusy(key);
    const r = await api(url, 'POST');
    setBusy(null);
    setNotice(r.ok ? (okText ? { tone: 'ok', text: okText } : null) : { tone: 'err', text: r.code === 'network' ? tErr('network') : tErr('generic') });
    if (r.ok) router.refresh();
  }

  const row = (s: SessionRow) => {
    const d = describeDevice(s.userAgent);
    const label = [d.browser, d.os].filter(Boolean).join(' · ') || t('unknownDevice');
    return (
      <div className="row" key={s.id}>
        <span className="avatar" style={{ background: 'var(--surface-muted)', color: 'var(--text-secondary)' }}>
          <HugeiconsIcon icon={d.mobile ? SmartPhone01Icon : ComputerIcon} className="ico" />
        </span>
        <div className="grow">
          <b style={{ fontWeight: 500 }}>{s.userName ?? label}</b>{' '}
          {s.current && <span className="pill2 accent">{t('thisDevice')}</span>}
          <div className="muted" style={{ fontSize: 13 }}>
            {s.userName ? `${label} · ` : ''}
            {t('active', { when: relativeTime(s.updatedAt, locale) })}
          </div>
        </div>
        {!s.current && (
          <button type="button" className="btn btn-secondary btn-sm" disabled={busy === s.id} onClick={() => run(s.id, `/api/sessions/${s.id}/revoke`)}>
            {t('revoke')}
          </button>
        )}
      </div>
    );
  };

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <p className="muted">{t('subtitle')}</p>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={busy === 'others' || mine.length < 2}
          onClick={() => run('others', '/api/sessions/revoke-others', t('revokeOthersDone'))}
        >
          <HugeiconsIcon icon={Logout01Icon} className="ico" />
          {t('revokeOthers')}
        </button>
      </div>
      {notice && <Banner tone={notice.tone} onClose={() => setNotice(null)}>{notice.text}</Banner>}
      <div className="card">
        <div className="card-h">
          <h2>{t('mine')}</h2>
        </div>
        {mine.map(row)}
      </div>
      {isOwner && (
        <div className="card">
          <div className="card-h">
            <div>
              <h2>{t('team')}</h2>
              <p className="muted" style={{ fontSize: 13 }}>{t('teamHelp')}</p>
            </div>
          </div>
          {team.length ? team.map(row) : <p className="muted card-b">{t('none')}</p>}
        </div>
      )}
    </>
  );
}
