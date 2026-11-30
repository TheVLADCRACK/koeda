'use client';
import { displayPhone, formatMoney, parseAmount } from '@koeda/core';
import { Copy01Icon, Download04Icon, PrinterIcon, WhatsappIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useRef, useState } from 'react';
import type { PartnerDue, PayoutsData, Transfer } from '@/lib/payouts-data';
import { currencyLabel } from '../form/country';
import { Dialog } from '../form/dialog';
import { Banner } from '../form/fields';
import { api } from '../team/api';
import { downloadPdf, type PdfDoc } from './pdf';
import { Crumb } from '../shell/crumb';
import { PayoutNumber } from './operator';
import { CopyValue } from '../form/copy-value';

type Rights = { record: boolean; dispute: boolean };
type Tab = 'toPay' | 'debtors' | 'history' | 'disputes';
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');

/**
 * Reversements (A-26) : l'agence paie à la main (Mobile Money, espèces) puis enregistre ici ; reçu (A-43) aussitôt.
 * Solde négatif : paiement reçu du partenaire, ou déduction sur les prochaines livraisons.
 */
export function Payouts({ data, rights }: { data: PayoutsData; rights: Rights }) {
  const t = useTranslations('payouts');
  const locale = useLocale();
  const [tab, setTab] = useState<Tab>('toPay');
  const [form, setForm] = useState<{ kind: 'payout' | 'payment'; due: PartnerDue } | null>(null);
  const [receipt, setReceipt] = useState<string | null>(null);
  const [reverse, setReverse] = useState<Transfer | null>(null);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const money = (n: number) => formatMoney(n, data.currency, data.decimals, locale);
  const openDisputes = data.disputes.filter((d) => !d.closedAt).length;

  async function copy(number: string) {
    try {
      await navigator.clipboard.writeText(number);
      setNotice({ tone: 'ok', text: t('copied') });
    } catch (error) {
      console.error('Copie impossible', error);
    }
  }

  const tabs: [Tab, number | null][] = [
    ['toPay', data.toPay.length],
    ['debtors', data.debtors.length],
    ['history', null],
    ['disputes', openDisputes],
  ];
  const receiptTransfer = data.transfers.find((x) => x.id === receipt);

  return (
    <>
      <div className="pgh">
        <div>
          <Crumb path={['money',  'payouts']} />
          <h1>{t('title')}</h1>
          <p className="sub">{t('subtitle')}</p>
        </div>
      </div>
      {notice && (
        <div style={{ marginBottom: 12 }}>
          <Banner tone={notice.tone} onClose={() => setNotice(null)}>{notice.text}</Banner>
        </div>
      )}
      <div className="seg2" role="tablist" style={{ marginBottom: 14 }}>
        {tabs.map(([k, n]) => (
          <label key={k}>
            <input type="radio" name="payout-tab" checked={tab === k} onChange={() => setTab(k)} />
            {t(`tabs.${k}`)}
            {n ? <span className="cnt num" style={{ marginLeft: 6 }}>{n}</span> : null}
          </label>
        ))}
      </div>

      {tab === 'toPay' && (
        <List empty={t('emptyToPay')}>
          {data.toPay.map((x) => (
            <DueRow key={x.partnerId} due={x} money={money} onCopy={copy}>
              {rights.record && <button type="button" className="btn btn-primary btn-sm" onClick={() => setForm({ kind: 'payout', due: x })}>{t('markPaid')}</button>}
            </DueRow>
          ))}
        </List>
      )}
      {tab === 'debtors' && (
        <List empty={t('emptyDebtors')}>
          {data.debtors.map((x) => (
            <DueRow key={x.partnerId} due={x} money={money} debtor>
              {rights.record && <button type="button" className="btn btn-secondary btn-sm" onClick={() => setForm({ kind: 'payment', due: x })}>{t('receivePayment')}</button>}
            </DueRow>
          ))}
        </List>
      )}
      {tab === 'history' && (
        <List empty={t('emptyHistory')}>
          {data.transfers.map((x) => (
            <li key={x.id} className="st-item" style={{ cursor: 'default' }}>
              <span style={{ flex: 1, minWidth: 0 }}>
                <b>{x.partner}</b> · {t(x.kind === 'payout' ? 'payoutKind' : 'paymentKind')} n° {x.receiptNumber}
                {x.reversed && <span className="pill2 warn" style={{ marginLeft: 6 }}>{t('reversed')}</span>}
                <span className="muted num" style={{ display: 'block', fontSize: 12 }}>
                  {new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: data.timezone }).format(new Date(x.at))}
                  {x.by && ` · ${t('by', { name: x.by })}`}
                </span>
              </span>
              <b className="num" style={x.amount < 0 ? { color: 'var(--danger-text)' } : undefined}>{money(x.amount)}</b>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReceipt(x.id)}>{t('open')}</button>
              {rights.record && x.amount > 0 && !x.reversed && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReverse(x)}>{t('reverse')}</button>
              )}
            </li>
          ))}
        </List>
      )}
      {tab === 'disputes' && <Disputes data={data} canAct={rights.dispute} />}

      {form && (
        <TransferDialog
          kind={form.kind}
          due={form.due}
          data={data}
          onClose={() => setForm(null)}
          onSaved={(id) => {
            setForm(null);
            setReceipt(id);
          }}
        />
      )}
      {receipt && <ReceiptDialog id={receipt} transfer={receiptTransfer} data={data} onClose={() => setReceipt(null)} />}
      <ReverseDialog transfer={reverse} money={money} onClose={() => setReverse(null)} />
    </>
  );
}

function List({ empty, children }: { empty: string; children: React.ReactNode[] }) {
  return children.length ? <ul className="st-list" style={{ listStyle: 'none', margin: 0, padding: 0 }}>{children}</ul> : <div className="card card-b muted" style={{ textAlign: 'center', padding: 28 }}>{empty}</div>;
}

function DueRow({ due, money, debtor, onCopy, children }: { due: PartnerDue; money: (n: number) => string; debtor?: boolean; onCopy?: (n: string) => void; children: React.ReactNode }) {
  const t = useTranslations('payouts');
  const n = due.numbers[0];
  return (
    <li className="st-item" style={{ cursor: 'default', flexWrap: 'wrap' }}>
      <span className="avatar" style={{ borderRadius: 10 }}>{initials(due.partner)}</span>
      <span style={{ flex: '1 1 200px', minWidth: 0 }}>
        <b>{due.partner}</b>
        <span className="muted num" style={{ display: 'block', fontSize: 12 }}>
          {debtor ? t('debtorHelp') : n ? `${n.operator} · ${displayPhone(n.number)} · ${n.holder}` : t('noNumber')}
        </span>
      </span>
      <b className="num" style={{ fontSize: 16, color: debtor ? 'var(--danger-text)' : undefined }}>{debtor ? t('debtorLine', { amount: money(-due.balance) }) : money(due.balance)}</b>
      <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {!debtor && n && onCopy && (
          <CopyValue value={n.number} className="btn btn-secondary btn-sm">
            <HugeiconsIcon icon={Copy01Icon} className="ico" />
            {t('copy')}
          </CopyValue>
        )}
        {children}
      </span>
    </li>
  );
}

function TransferDialog({ kind, due, data, onClose, onSaved }: { kind: 'payout' | 'payment'; due: PartnerDue; data: PayoutsData; onClose: () => void; onSaved: (id: string) => void }) {
  const t = useTranslations('payouts');
  const tf = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const id = useId();
  const major = (n: number) => String(Math.abs(n) / 10 ** data.decimals);
  const [amount, setAmount] = useState(major(due.balance));
  // Moyens proposés : numéros du partenaire, puis les opérateurs du pays, espèces et autre.
  const methods: { key: string; label: string; number?: string; holder?: string }[] = [
    ...due.numbers.map((n) => ({ key: `n:${n.number}`, label: n.operator, number: n.number, holder: n.holder })),
    ...data.operators.filter((o) => !due.numbers.some((n) => n.operatorCode === o.code)).slice(0, 4).map((o) => ({ key: `o:${o.code}`, label: o.name })),
    { key: 'cash', label: t('cash') },
    { key: 'other', label: t('other') },
  ];
  const [method, setMethod] = useState(methods[0]!.key);
  const [reference, setReference] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(crypto.randomUUID());
  const chosen = methods.find((m) => m.key === method)!;
  const n = due.numbers[0];

  async function save() {
    const v = parseAmount(amount, data.decimals);
    if (v === null || v <= 0) return setError(t('invalidAmount'));
    setBusy(true);
    const code = method.startsWith('n:') ? (due.numbers.find((x) => `n:${x.number}` === method)?.operatorCode ?? 'other') : method.startsWith('o:') ? method.slice(2) : method;
    const r = await api<{ id: string }>('/api/transfers', 'POST', {
      partnerId: due.partnerId,
      kind,
      amount,
      method: code,
      payoutNumber: chosen.number,
      holderName: chosen.holder,
      reference: reference.trim() || undefined,
      clientRequestId: requestId.current,
    });
    setBusy(false);
    if (!r.ok) return setError(r.code === 'forbidden' ? tf('team.errors.forbidden') : r.code === 'network' ? tf('errors.network') : tf('errors.generic'));
    router.refresh();
    onSaved(r.data.id);
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={t(kind === 'payout' ? 'payoutTitle' : 'paymentTitle', { partner: due.partner })}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>{t('cancel')}</button>
          <button type="button" className="btn btn-primary" disabled={busy} aria-busy={busy} onClick={save}>{t('save')}</button>
        </>
      }
    >
      {kind === 'payout' && n && (
        <div style={{ marginBottom: 14 }}>
          <PayoutNumber code={n.operatorCode ?? ''} operator={n.operator} number={n.number} holder={n.holder ?? due.partner} copyLabel={t('copy')} />
        </div>
      )}
      <div className="field">
        <label htmlFor={`${id}-a`}>{t(kind === 'payout' ? 'amountPaid' : 'amountReceived')}</label>
        <div className="input">
          <input id={`${id}-a`} className="num" inputMode={data.decimals ? 'decimal' : 'numeric'} value={amount} onChange={(e) => { setAmount(e.target.value.replace(/[^\d\s.,]/g, '')); setError(null); }} />
          <span className="suf">{currencyLabel(data.currency, locale)}</span>
        </div>
        <span className="help">{t('prefilled')}</span>
      </div>
      <span className="lbl">{t('method')}</span>
      <div className="reasons" role="radiogroup" aria-label={t('method')}>
        {methods.map((m) => (
          <label key={m.key}>
            <input type="radio" name={`${id}-m`} checked={method === m.key} onChange={() => setMethod(m.key)} />
            {m.label}
          </label>
        ))}
      </div>
      <div className="field">
        <label htmlFor={`${id}-r`}>{t('reference')}</label>
        <div className="input">
          <input id={`${id}-r`} maxLength={80} autoComplete="off" placeholder={t('referencePlaceholder')} value={reference} onChange={(e) => setReference(e.target.value)} />
        </div>
      </div>
      {error && <p className="help err" role="alert">{error}</p>}
    </Dialog>
  );
}

/** Reçu de reversement ou de paiement (A-43), régénéré à l'identique à partir des données ; jamais stocké. */
function ReceiptDialog({ id, transfer, data, onClose }: { id: string; transfer: Transfer | undefined; data: PayoutsData; onClose: () => void }) {
  const t = useTranslations('payouts');
  const ts = useTranslations('statements');
  const locale = useLocale();
  const money = (n: number) => formatMoney(n, data.currency, data.decimals, locale);
  if (!transfer) {
    return (
      <Dialog open onClose={onClose} title="…" footer={<button type="button" className="btn btn-secondary" onClick={onClose}>{t('close')}</button>}>
        <p className="muted" data-id={id}>…</p>
      </Dialog>
    );
  }
  const x = transfer;
  const due = [...data.toPay, ...data.debtors].find((d) => d.partnerId === x.partnerId);
  const balance = due?.balance ?? 0;
  const stamp = new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeStyle: 'short', timeZone: data.timezone }).format(new Date(x.at));
  const methodName = x.method === 'cash' ? t('cash') : x.method === 'other' ? t('other') : (data.operators.find((o) => o.code === x.method)?.name ?? x.method);
  const heading = x.amount < 0 ? t('reversalTitle', { number: x.receiptNumber }) : t(x.kind === 'payout' ? 'receiptTitle' : 'paymentReceiptTitle', { number: x.receiptNumber });
  const rows: [string, string][] = [
    [t('partner'), x.partner],
    ...(x.statementNumber ? [[t('statement'), t('statementValue', { number: x.statementNumber })] as [string, string]] : []),
    [t('methodLabel'), x.payoutNumber ? `${methodName} · ${displayPhone(x.payoutNumber)}` : methodName],
    ...(x.holderName ? [[t('holder'), x.holderName] as [string, string]] : []),
    ...(x.reference ? [[t('referenceLabel'), x.reference] as [string, string]] : []),
  ];
  const amountLabel = t(x.kind === 'payout' ? 'amountOut' : 'amountIn');
  const doc: PdfDoc = {
    fileName: `${t('file')}-${x.receiptNumber}-${x.partner.replace(/[^\p{L}\p{N}]+/gu, '-')}.pdf`,
    title: heading,
    subtitle: stamp,
    agency: data.agency,
    lines: rows.map(([k, v]) => `${k} : ${v}`),
    totals: [
      { label: amountLabel, value: money(Math.abs(x.amount)), strong: true },
      { label: t('remaining'), value: money(balance) },
    ],
    signature: { before: t('signatureBefore'), word: 'Koeda', url: data.siteUrl },
    date: new Date(x.at),
    id: `${data.prefix}R${x.receiptNumber}`,
  };
  const text = [`*${heading}*`, stamp, data.agency, '', ...rows.map(([k, v]) => `${k} : ${v}`), `*${amountLabel} : ${money(Math.abs(x.amount))}*`, `${t('remaining')} : ${money(balance)}`, '', `${t('signatureBefore')} Koeda${data.siteUrl ? ` ${data.siteUrl}` : ''}`].join('\n');

  return (
    <Dialog
      open
      onClose={onClose}
      title={t(x.kind === 'payout' ? 'receiptDone' : 'paymentDone', { amount: money(Math.abs(x.amount)), partner: x.partner, balance: money(balance) })}
      footer={<button type="button" className="btn btn-secondary" onClick={onClose}>{t('close')}</button>}
    >
      <div className="doc print-doc">
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <h2 style={{ fontSize: 16 }}>{heading}</h2>
            <p className="muted">{stamp}</p>
          </div>
          <b>{data.agency}</b>
        </div>
        <dl className="kv" style={{ marginTop: 14 }}>
          {rows.map(([k, v]) => (
            <div key={k} style={{ display: 'contents' }}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <div className="sumrow big num">
          <span>{amountLabel}</span>
          <span>{money(Math.abs(x.amount))}</span>
        </div>
        <div className="sumrow num">
          <span className="muted">{t('remaining')}</span>
          <b>{money(balance)}</b>
        </div>
        <p className="muted" style={{ marginTop: 14, fontSize: 12 }}>
          {t('signatureBefore')} {data.siteUrl ? <a className="link" href={data.siteUrl} target="_blank" rel="noopener noreferrer">Koeda</a> : 'Koeda'}
        </p>
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
        <a className="btn btn-primary btn-sm" href={`https://wa.me/${x.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">
          <HugeiconsIcon icon={WhatsappIcon} className="ico" />
          {ts('share')}
        </a>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => void downloadPdf(doc)}>
          <HugeiconsIcon icon={Download04Icon} className="ico" />
          {ts('download')}
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.print()}>
          <HugeiconsIcon icon={PrinterIcon} className="ico" />
          {ts('print')}
        </button>
      </div>
    </Dialog>
  );
}

function ReverseDialog({ transfer, money, onClose }: { transfer: Transfer | null; money: (n: number) => string; onClose: () => void }) {
  const t = useTranslations('payouts');
  const tf = useTranslations();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run() {
    if (!transfer) return;
    setBusy(true);
    const r = await api('/api/transfers', 'POST', { partnerId: transfer.partnerId, kind: transfer.kind, method: transfer.method, reverses: transfer.id, clientRequestId: crypto.randomUUID() });
    setBusy(false);
    if (!r.ok) return setError(tf('errors.generic'));
    router.refresh();
    onClose();
  }
  return (
    <Dialog
      open={!!transfer}
      onClose={onClose}
      title={t('reverseTitle')}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>{t('cancel')}</button>
          <button type="button" className="btn btn-danger" disabled={busy} onClick={run}>{t('reverseConfirm')}</button>
        </>
      }
    >
      <p>{transfer && t('reverseLead', { amount: money(transfer.amount) })}</p>
      {error && <p className="help err">{error}</p>}
    </Dialog>
  );
}

function Disputes({ data, canAct }: { data: PayoutsData; canAct: boolean }) {
  const t = useTranslations('payouts');
  const tf = useTranslations();
  const router = useRouter();
  const [answering, setAnswering] = useState<string | null>(null);
  const [response, setResponse] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function close(id: string) {
    if (response.trim().length < 3) return setError(t('response'));
    setBusy(true);
    const r = await api(`/api/disputes/${id}/close`, 'POST', { response: response.trim() });
    setBusy(false);
    if (!r.ok) return setError(tf('errors.generic'));
    setAnswering(null);
    setResponse('');
    router.refresh();
  }
  if (!data.disputes.length) return <div className="card card-b muted" style={{ textAlign: 'center', padding: 28 }}>{t('emptyDisputes')}</div>;
  return (
    <ul className="st-list" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
      {data.disputes.map((d) => (
        <li key={d.id} className="st-item" style={{ cursor: 'default', display: 'block' }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <span className={`pill2${d.closedAt ? '' : ' warn'}`}>{t(d.closedAt ? 'disputeClosed' : 'disputeOpen')}</span>
            <b style={{ flex: 1 }}>{t('disputeClaim', { partner: d.partner, number: d.number, claim: d.claim })}</b>
            <Link className="link" href={`/orders/archives?q=${encodeURIComponent(d.number)}&days=90`}>{t('openOrder')}</Link>
          </div>
          {d.response && <p className="muted" style={{ marginTop: 6 }}>{t('responseLabel', { text: d.response })}</p>}
          {!d.closedAt && canAct && (
            answering === d.id ? (
              <div style={{ marginTop: 8 }}>
                <textarea className="ta" aria-label={t('response')} maxLength={500} value={response} onChange={(e) => { setResponse(e.target.value); setError(null); }} />
                {error && <p className="help err">{error}</p>}
                <button type="button" className="btn btn-primary btn-sm" style={{ marginTop: 6 }} disabled={busy} onClick={() => close(d.id)}>{t('respond')}</button>
              </div>
            ) : (
              <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: 8 }} onClick={() => setAnswering(d.id)}>{t('respond')}</button>
            )
          )}
        </li>
      ))}
    </ul>
  );
}
