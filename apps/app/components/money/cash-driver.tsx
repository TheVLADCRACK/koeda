'use client';
import { formatMoney, parseAmount } from '@koeda/core';
import { Alert02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useRef, useState } from 'react';
import type { DriverCash } from '@/lib/cash-data';
import { currencyLabel } from '../form/country';
import { Dialog } from '../form/dialog';
import { Banner } from '../form/fields';
import { api } from '../team/api';
import { dayLabel } from './cash-day';
import { DayPicker } from './day-picker';

type Rights = { deposit: boolean; gap: boolean };

/**
 * Fiche de caisse d'un livreur (A-24) : reste à remettre, colis à rendre, versements et écarts.
 * Rien ne se modifie : un versement erroné s'annule par une écriture inverse, visible dans l'historique.
 */
export function CashDriver({ data, today, rights }: { data: NonNullable<DriverCash>; today: string; rights: Rights }) {
  const t = useTranslations('cash');
  const tn = useTranslations('network');
  const tf = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const id = useId();
  const r = data.row;
  const money = (n: number) => formatMoney(n, data.currency, data.decimals, locale);
  const major = (n: number) => String(n / 10 ** data.decimals);
  const symbol = currencyLabel(data.currency, locale);
  const [amount, setAmount] = useState(r.remaining > 0 ? major(r.remaining) : '');
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [gapOpen, setGapOpen] = useState(false);
  const [reverse, setReverse] = useState<{ id: string; amount: number } | null>(null);
  const requestId = useRef(crypto.randomUUID());
  const time = (iso: string) => new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone: data.timezone }).format(new Date(iso));

  async function call(url: string, body: object, ok?: string) {
    if (busy) return false;
    setBusy(true);
    const res = await api(url, 'POST', body);
    setBusy(false);
    if (res.ok) {
      if (ok) setNotice({ tone: 'ok', text: ok });
      router.refresh();
      return true;
    }
    setNotice({ tone: 'err', text: res.code === 'forbidden' ? tf('team.errors.forbidden') : res.code === 'network' ? tf('errors.network') : tf('errors.generic') });
    return false;
  }

  async function handover() {
    const value = parseAmount(amount, data.decimals);
    if (value === null || value <= 0) return setNotice({ tone: 'err', text: t('invalidAmount') });
    if (await call('/api/cash/handovers', { driverId: r.driverId, amount, clientRequestId: requestId.current }, t('saved', { amount: money(value) }))) {
      requestId.current = crypto.randomUUID();
      setAmount('');
    }
  }

  const reasonOf = (p: (typeof data.parcels)[number]) => (p.reason ? (p.reason.label ?? (p.reason.key ? tf(`reasons.defaults.${p.reason.key}` as never) : '')) : '');

  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb">{tn('money')} / <Link href="/cash">{t('menu')}</Link> / {r.name}</div>
          <h1>{r.name}</h1>
          <p className="sub">{dayLabel(data.day, locale)}</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <DayPicker day={data.day} max={today} label={t('changeDay')} />
          {rights.deposit && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setGapOpen(true)}>
              <HugeiconsIcon icon={Alert02Icon} className="ico" />
              {t('gap')}
            </button>
          )}
        </div>
      </div>
      {notice && (
        <div style={{ marginBottom: 12 }}>
          <Banner tone={notice.tone} onClose={() => setNotice(null)}>{notice.text}</Banner>
        </div>
      )}
      <div className="money-grid">
        <div className="stack-16">
          <div className="card card-b">
            <div className="kpis" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', marginBottom: 12 }}>
              <Mini label={t('received')} value={String(r.received)} />
              <Mini label={t('delivered')} value={String(r.delivered)} color="var(--success-text)" />
              <Mini label={t('failedCancelled')} value={`${r.failed} · ${r.cancelled}`} />
            </div>
            <div className="num">
              <Row label={t('amountCollected')} value={money(r.collectedDay)} />
              {r.previous !== 0 && <Row label={t('previous')} value={money(r.previous)} />}
              <Row label={t('alreadyHanded')} value={money(r.handedDay)} />
              {r.lossesDay !== 0 && <Row label={t('losses')} value={money(r.lossesDay)} />}
              <div className="sumrow big">
                <span style={{ fontSize: 15 }}>{t('toHand')}</span>
                <span style={{ fontSize: 24, color: r.remaining > 0 ? 'var(--orange-text)' : undefined }}>{money(r.remaining)}</span>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-h" style={{ display: 'block' }}>
              <h2>{t('parcels')}</h2>
              <p className="muted" style={{ fontSize: 13 }}>{t('parcelsHelp')}</p>
            </div>
            {data.parcels.length ? (
              <>
                <ul style={{ listStyle: 'none', margin: 0, padding: '4px 16px' }}>
                  {data.parcels.map((p) => (
                    <li key={p.id} style={{ padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                      <label className="check" style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                        <input
                          type="checkbox"
                          disabled={!rights.deposit}
                          checked={checked.has(p.id)}
                          onChange={(e) =>
                            setChecked((s) => {
                              const n = new Set(s);
                              if (e.target.checked) n.add(p.id);
                              else n.delete(p.id);
                              return n;
                            })
                          }
                        />
                        <span>
                          <b>{p.items.map((it) => `${it.label} × ${it.quantity}`).join(', ')}</b> · {p.partner}
                          <span className="muted num" style={{ display: 'block', fontSize: 12 }}>
                            {`${data.prefix}-${String(p.number).padStart(5, '0')}`} · {tf(`pipeline.badges.${p.status}` as never)}
                            {reasonOf(p) && `, ${reasonOf(p)}`}
                            {p.daysHeld >= 2 && <span className="down"> · {t('since', { n: p.daysHeld })}</span>}
                          </span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
                {rights.deposit && (
                  <div style={{ padding: 12 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={busy || !checked.size}
                      onClick={async () => (await call('/api/cash/returns', { orderIds: [...checked] })) && setChecked(new Set())}
                    >
                      {t('markReturned', { n: checked.size })}
                    </button>
                  </div>
                )}
              </>
            ) : (
              <p className="muted" style={{ padding: 16 }}>{t('noParcels')}</p>
            )}
          </div>
        </div>

        <div className="stack-16">
          {rights.deposit && data.isToday && (
            <div className="card card-b">
              <h2 style={{ fontSize: 15, fontWeight: 600 }}>{t('handover')}</h2>
              <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>{t('handoverLead', { name: r.name.split(' ')[0] ?? r.name })}</p>
              <div className="field">
                <label htmlFor={`${id}-amount`}>{t('amountReceived')}</label>
                <div className="input">
                  <input id={`${id}-amount`} className="num" inputMode={data.decimals ? 'decimal' : 'numeric'} value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d\s.,]/g, ''))} />
                  <span className="suf">{symbol}</span>
                </div>
                <span className="help">{t('prefilled')}</span>
              </div>
              <button type="button" className="btn btn-primary btn-block" disabled={busy} aria-busy={busy} onClick={handover}>{t('saveHandover')}</button>
            </div>
          )}

          <div className="card">
            <div className="card-h"><h2>{t('handoversDay')}</h2></div>
            {data.handovers.length ? (
              <ul style={{ listStyle: 'none', margin: 0, padding: '4px 16px' }}>
                {data.handovers.map((h) => (
                  <li key={h.id} className="sumrow num" style={{ borderBottom: '1px solid var(--border)', padding: '10px 0', alignItems: 'center' }}>
                    <span className="muted">
                      {t(h.amount < 0 ? 'reversal' : 'receivedBy', { time: time(h.at), by: h.by ?? '—' })}
                      {h.reversed && ` · ${t('reversed')}`}
                    </span>
                    <span style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                      <b style={h.reversed || h.amount < 0 ? { textDecoration: h.reversed ? 'line-through' : undefined, color: h.amount < 0 ? 'var(--danger-text)' : undefined } : undefined}>{money(h.amount)}</b>
                      {rights.deposit && h.amount > 0 && !h.reversed && (
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReverse({ id: h.id, amount: h.amount })}>{t('reverse')}</button>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted" style={{ padding: 16 }}>{t('noHandover')}</p>
            )}
          </div>

          {data.discrepancies.length > 0 && (
            <div className="card">
              <div className="card-h" style={{ display: 'block' }}>
                <h2>{t('gaps')}</h2>
                <p className="muted" style={{ fontSize: 13 }}>{t('decisionHelp')}</p>
              </div>
              <ul style={{ listStyle: 'none', margin: 0, padding: '4px 16px' }}>
                {data.discrepancies.map((x) => (
                  <li key={x.id} style={{ padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                    <div className="sumrow num" style={{ padding: 0 }}>
                      <span>{x.reason}</span>
                      <b className="down">− {money(x.amount)}</b>
                    </div>
                    {x.decision ? (
                      <span className="pill2">{x.decision === 'loss' ? t('decidedLoss') : t('decidedCarry')}</span>
                    ) : rights.gap ? (
                      <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                        <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => call(`/api/cash/discrepancies/${x.id}/decide`, { decision: 'carry_over' })}>{t('carryOver')}</button>
                        <button type="button" className="btn btn-danger btn-sm" disabled={busy} onClick={() => call(`/api/cash/discrepancies/${x.id}/decide`, { decision: 'loss' })}>{t('loss')}</button>
                      </div>
                    ) : (
                      <span className="pill2 warn">{t('gapPending')}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {gapOpen && <GapDialog name={r.name} driverId={r.driverId} symbol={symbol} decimals={data.decimals} busy={busy} call={call} onClose={() => setGapOpen(false)} />}
      <Dialog
        open={!!reverse}
        onClose={() => setReverse(null)}
        title={t('reverseTitle')}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setReverse(null)}>{tf('pipeline.back')}</button>
            <button
              type="button"
              className="btn btn-danger"
              disabled={busy}
              onClick={async () => (await call('/api/cash/handovers', { driverId: r.driverId, reverses: reverse!.id, clientRequestId: crypto.randomUUID() })) && setReverse(null)}
            >
              {t('reverse')}
            </button>
          </>
        }
      >
        <p>{reverse && t('reverseLead', { amount: money(reverse.amount) })}</p>
      </Dialog>
    </>
  );
}

function GapDialog({ name, driverId, symbol, decimals, busy, call, onClose }: { name: string; driverId: string; symbol: string; decimals: number; busy: boolean; call: (u: string, b: object) => Promise<boolean>; onClose: () => void }) {
  const t = useTranslations('cash');
  const tp = useTranslations('pipeline');
  const id = useId();
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  async function save() {
    const v = parseAmount(amount, decimals);
    if (v === null || v <= 0) return setError(t('invalidAmount'));
    if (reason.trim().length < 3) return setError(t('gapReason'));
    if (await call('/api/cash/discrepancies', { driverId, amount, reason: reason.trim() })) onClose();
  }
  return (
    <Dialog
      open
      onClose={onClose}
      title={t('gap')}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>{tp('back')}</button>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={save}>{t('gap')}</button>
        </>
      }
    >
      <p className="muted" style={{ marginBottom: 12 }}>{t('gapLead', { name: name.split(' ')[0] ?? name })}</p>
      <div className="field">
        <label htmlFor={`${id}-a`}>{t('gapAmount')}</label>
        <div className="input">
          <input id={`${id}-a`} className="num" inputMode={decimals ? 'decimal' : 'numeric'} value={amount} onChange={(e) => { setAmount(e.target.value.replace(/[^\d\s.,]/g, '')); setError(null); }} />
          <span className="suf">{symbol}</span>
        </div>
      </div>
      <div className="field">
        <label htmlFor={`${id}-r`}>{t('gapReason')}</label>
        <textarea id={`${id}-r`} className="ta" maxLength={200} value={reason} onChange={(e) => { setReason(e.target.value); setError(null); }} />
      </div>
      {error && <p className="help err" role="alert">{error}</p>}
    </Dialog>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="sumrow">
      <span className="muted">{label}</span>
      <b>{value}</b>
    </div>
  );
}

function Mini({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div>
      <div className="muted" style={{ fontSize: 12 }}>{label}</div>
      <div className="num" style={{ fontSize: 20, fontWeight: 600, color }}>{value}</div>
    </div>
  );
}
