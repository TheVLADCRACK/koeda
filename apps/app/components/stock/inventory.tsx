'use client';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Banner } from '../form/fields';
import { api } from '../team/api';

type Row = { id: string; name: string; variant: string | null; partner: string; expected: number };

/** Inventaire du jour (A-29) : liste courte ; un écart demande un motif et devient un mouvement d'ajustement. */
export function Inventory({ rows, title }: { rows: Row[]; title?: string }) {
  const t = useTranslations('stock');
  const tf = useTranslations();
  const router = useRouter();
  const [counted, setCounted] = useState<Record<string, string>>({});
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const filled = rows.filter((r) => counted[r.id] !== undefined && counted[r.id] !== '');

  async function validate() {
    const missing = filled.find((r) => Number(counted[r.id]) !== r.expected && (reasons[r.id] ?? '').trim().length < 3);
    if (missing) return setNotice({ tone: 'err', text: t('reasonNeeded') });
    setBusy(true);
    const r = await api('/api/stock/inventory', 'POST', {
      counts: filled.map((x) => ({ productId: x.id, expected: x.expected, counted: Number(counted[x.id]), reason: reasons[x.id]?.trim() || undefined })),
    });
    setBusy(false);
    if (!r.ok) return setNotice({ tone: 'err', text: r.code === 'stock_moved' ? t('moved') : r.code === 'forbidden' ? tf('team.errors.forbidden') : tf('errors.generic') });
    setCounted({});
    setReasons({});
    setNotice({ tone: 'ok', text: t('inventoryDone') });
    router.refresh();
  }

  return (
    <>
      <div className="pgh">
        <div>
          <p className="sub">{t('menu')}</p>
          <h1>{title ?? t('inventory')}</h1>
          <p className="sub">{t('inventoryLead', { n: rows.length })}</p>
        </div>
      </div>
      {notice && (
        <div style={{ marginBottom: 12 }}>
          <Banner tone={notice.tone} onClose={() => setNotice(null)}>{notice.text}</Banner>
        </div>
      )}
      {rows.length > 0 && (
        <div className="card" style={{ overflowX: 'auto' }}>
          <table className="tbl num">
            <thead>
              <tr>
                <th>{t('cols.product')}</th>
                <th className="r">{t('expected')}</th>
                <th className="r">{t('counted')}</th>
                <th className="r">{t('gap')}</th>
                <th>{t('reason')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const c = counted[r.id];
                const gap = c === undefined || c === '' ? null : Number(c) - r.expected;
                return (
                  <tr key={r.id}>
                    <td>
                      <b>{r.name}</b>
                      {r.variant && <span className="muted"> {r.variant}</span>}
                      <span className="muted" style={{ display: 'block', fontSize: 12 }}>{r.partner}</span>
                    </td>
                    <td className="r">{r.expected}</td>
                    <td className="r">
                      <div className="input" style={{ width: 80, marginLeft: 'auto' }}>
                        <input aria-label={`${t('counted')} ${r.name}`} className="num" inputMode="numeric" value={c ?? ''} onChange={(e) => setCounted((x) => ({ ...x, [r.id]: e.target.value.replace(/\D/g, '').slice(0, 7) }))} />
                      </div>
                    </td>
                    <td className="r" style={gap ? { color: 'var(--danger-text)', fontWeight: 600 } : undefined}>{gap === null ? '—' : gap > 0 ? `+${gap}` : gap}</td>
                    <td>
                      {gap ? (
                        <div className="input" style={{ minWidth: 160 }}>
                          <input aria-label={`${t('reason')} ${r.name}`} maxLength={200} value={reasons[r.id] ?? ''} onChange={(e) => setReasons((x) => ({ ...x, [r.id]: e.target.value }))} />
                        </div>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div style={{ padding: 12 }}>
            <button type="button" className="btn btn-primary btn-sm" disabled={busy || !filled.length} onClick={validate}>{t('validate')}</button>
          </div>
        </div>
      )}
    </>
  );
}
