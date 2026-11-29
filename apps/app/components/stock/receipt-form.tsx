'use client';
import { Add01Icon, Cancel01Icon, Download04Icon, MinusSignIcon, PlusSignIcon, PrinterIcon, WhatsappIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useId, useRef, useState } from 'react';
import type { loadReceipt, StockProduct } from '@/lib/stock-data';
import { Banner } from '../form/fields';
import { downloadPdf, type PdfDoc } from '../money/pdf';
import { api } from '../team/api';

type Receipt = NonNullable<Awaited<ReturnType<typeof loadReceipt>>>;
type Line = { key: string; productId: string | null; name: string; variant: string; quantity: number };
type Preview = { agency: string; by: string; timezone: string; siteUrl: string | null };
const NEW = 'new';

/**
 * Bon de réception (A-28) : produits reçus avec leur quantité, aperçu du bon à droite.
 * Enregistrer d'abord ; le document (WhatsApp, PDF, impression) se produit ensuite, jamais stocké.
 */
export function ReceiptForm({ partner, partners, products, receipt, preview }: { partner: { id: string; name: string }; partners: { id: string; name: string }[]; products: StockProduct[]; receipt: Receipt | null; preview: Preview }) {
  const t = useTranslations('stock');
  const tf = useTranslations();
  const router = useRouter();
  const path = usePathname();
  const id = useId();
  const catalogue = products.filter((p) => !p.archived);
  const [lines, setLines] = useState<Line[]>([]);
  const [picking, setPicking] = useState(true);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(crypto.randomUUID());
  const set = (key: string, patch: Partial<Line>) => setLines((l) => l.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const label = (p: { name: string; variant: string | null }) => (p.variant ? `${p.name} ${p.variant}` : p.name);
  const remaining = catalogue.filter((p) => !lines.some((l) => l.productId === p.id));

  function pick(value: string) {
    if (!value) return;
    setLines((l) => [...l, { key: crypto.randomUUID(), productId: value === NEW ? null : value, name: '', variant: '', quantity: 1 }]);
    setPicking(false);
  }

  async function save() {
    if (!lines.length) return setError(t('chooseProduct'));
    if (lines.some((l) => l.quantity < 1 || (!l.productId && !l.name.trim()))) return setError(tf('fields.required'));
    setBusy(true);
    setError(null);
    const r = await api<{ id: string }>('/api/stock/receipts', 'POST', {
      partnerId: partner.id,
      lines: lines.map((l) => (l.productId ? { productId: l.productId, quantity: l.quantity } : { product: { name: l.name.trim(), variant: l.variant.trim() || undefined }, quantity: l.quantity })),
      note: note.trim() || undefined,
      clientRequestId: requestId.current,
    });
    if (!r.ok) {
      setBusy(false);
      return setError(r.code === 'name_taken' ? t('chooseCatalogue') : r.code === 'forbidden' ? tf('team.errors.forbidden') : tf('errors.generic'));
    }
    router.replace(`${path}?partner=${partner.id}&receipt=${r.data.id}`);
  }

  const draft: DocData = {
    number: null,
    at: new Date().toISOString(),
    agency: preview.agency,
    partner: partner.name,
    by: preview.by,
    timezone: preview.timezone,
    siteUrl: preview.siteUrl,
    lines: lines.map((l) => {
      const p = catalogue.find((x) => x.id === l.productId);
      return { product: p ? p.name : l.name.trim() || t('newProduct'), variant: p ? p.variant : l.variant.trim() || null, quantity: l.quantity };
    }),
  };

  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb">
            {tf('network.section')} / <Link href="/stock">{t('menu')}</Link> / {partner.name}
          </div>
          <h1>{t('newReceipt')}</h1>
          <p className="sub">{t('newReceiptLead')}</p>
        </div>
      </div>
      {receipt && <Banner tone="ok">{t('receiptSaved', { n: receipt.number, total: receipt.lines.reduce((a, l) => a + l.quantity, 0), partner: receipt.partner })}</Banner>}
      <div className="lgrid">
        <div className="sec">
          {error && <Banner tone="err">{error}</Banner>}
          <div className="field">
            <label htmlFor={`${id}-partner`}>{t('partner')}</label>
            <div className="input">
              <select id={`${id}-partner`} value={partner.id} disabled={!!receipt} onChange={(e) => router.replace(`${path}?partner=${e.target.value}`)}>
                {partners.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="lbl" style={{ marginBottom: 8 }}>{t('received')}</div>
          {receipt?.lines.map((l, i) => (
            <div key={i} className="rowx">
              <div className="grow"><b>{label({ name: l.product, variant: l.variant })}</b></div>
              <b className="num">{l.quantity}</b>
            </div>
          ))}
          {lines.map((l) => {
            const p = catalogue.find((x) => x.id === l.productId);
            return (
              <div key={l.key} className="rowx">
                <div className="grow">
                  {p ? (
                    <>
                      <b>{label(p)}</b>
                      <div className="muted">{t('inDepot', { n: p.depot })}</div>
                    </>
                  ) : (
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <div className="input" style={{ flex: '2 1 160px' }}>
                        <input aria-label={t('name')} placeholder={t('name')} maxLength={120} value={l.name} onChange={(e) => set(l.key, { name: e.target.value })} autoFocus />
                      </div>
                      <div className="input" style={{ flex: '1 1 110px' }}>
                        <input aria-label={t('variant')} placeholder={t('variant')} maxLength={60} value={l.variant} onChange={(e) => set(l.key, { variant: e.target.value })} />
                      </div>
                    </div>
                  )}
                </div>
                <div className="qty num">
                  <button type="button" aria-label={tf('orders.less')} onClick={() => (l.quantity <= 1 ? setLines((x) => x.filter((y) => y.key !== l.key)) : set(l.key, { quantity: l.quantity - 1 }))}>
                    <HugeiconsIcon icon={l.quantity <= 1 ? Cancel01Icon : MinusSignIcon} className="ico" />
                  </button>
                  <input aria-label={t('quantity')} inputMode="numeric" value={l.quantity} onChange={(e) => set(l.key, { quantity: Math.min(100000, Number(e.target.value.replace(/\D/g, '')) || 0) })} onBlur={() => l.quantity < 1 && set(l.key, { quantity: 1 })} />
                  <button type="button" aria-label={tf('orders.more')} onClick={() => set(l.key, { quantity: Math.min(100000, l.quantity + 1) })}>
                    <HugeiconsIcon icon={PlusSignIcon} className="ico" />
                  </button>
                </div>
              </div>
            );
          })}
          {!receipt && (
            <div className="rowx">
              {picking ? (
                <div className="input" style={{ flex: 1 }}>
                  <select aria-label={t('chooseProduct')} value="" onChange={(e) => pick(e.target.value)}>
                    <option value="" disabled>{t('chooseProduct')}</option>
                    {remaining.map((p) => (
                      <option key={p.id} value={p.id}>{`${label(p)} · ${t('inDepot', { n: p.depot })}`}</option>
                    ))}
                    <option value={NEW}>{t('newProduct')}</option>
                  </select>
                </div>
              ) : (
                <button type="button" className="btn btn-ghost btn-sm" style={{ padding: 0 }} onClick={() => setPicking(true)}>
                  <HugeiconsIcon icon={Add01Icon} className="ico" />
                  {t('addLine')}
                </button>
              )}
            </div>
          )}
          <div className="field" style={{ marginTop: 12 }}>
            <label htmlFor={`${id}-note`}>{t('noteLabel')} <span className="muted">{t('optional')}</span></label>
            <textarea id={`${id}-note`} className="ta" maxLength={300} placeholder={t('notePlaceholder')} value={note} disabled={!!receipt} onChange={(e) => setNote(e.target.value)} />
          </div>
          {receipt ? (
            <Link className="btn btn-secondary btn-block" href={`/stock?partner=${partner.id}`}>{t('backToStock')}</Link>
          ) : (
            <div style={{ display: 'flex', gap: 10 }}>
              <Link className="btn btn-secondary" style={{ flex: 1, justifyContent: 'center' }} href={`/stock?partner=${partner.id}`}>{t('cancel')}</Link>
              <button type="button" className="btn btn-primary" style={{ flex: 2, justifyContent: 'center' }} disabled={busy} aria-busy={busy} onClick={save}>{t('saveReceipt')}</button>
            </div>
          )}
        </div>
        <div>
          <ReceiptDoc data={receipt ? { ...receipt, by: receipt.by ?? '—' } : draft} whatsapp={receipt?.whatsapp ?? null} />
        </div>
      </div>
    </>
  );
}

type DocData = { number: number | null; at: string; agency: string; partner: string; by: string; timezone: string; siteUrl: string | null; note?: string | null; prefix?: string; lines: { product: string; variant: string | null; quantity: number }[] };

/** Aperçu du bon, identique avant et après l'enregistrement ; les actions ne s'ouvrent qu'une fois enregistré. */
function ReceiptDoc({ data: r, whatsapp }: { data: DocData; whatsapp: string | null }) {
  const t = useTranslations('stock');
  const ts = useTranslations('statements');
  const locale = useLocale();
  const saved = r.number !== null;
  const total = r.lines.reduce((a, l) => a + l.quantity, 0);
  const stamp = new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeStyle: 'short', timeZone: r.timezone }).format(new Date(r.at));
  const label = (l: DocData['lines'][number]) => (l.variant ? `${l.product} ${l.variant}` : l.product);
  const title = saved ? t('receiptTitle', { n: r.number! }) : t('receiptDraft');
  const doc: PdfDoc = {
    fileName: `${t('file')}-${r.number}-${r.partner.replace(/[^\p{L}\p{N}]+/gu, '-')}.pdf`,
    title,
    subtitle: `${r.agency} · ${stamp}`,
    agency: r.agency,
    lines: [t('receiptPartner', { partner: r.partner }), ...(r.note ? [r.note] : [])],
    table: { head: [t('cols.product'), t('quantity')], body: r.lines.map((l) => [label(l), String(l.quantity)]), right: [1] },
    totals: [{ label: t('total'), value: t('articles', { n: total }), strong: true }],
    notes: [t('receivedBy', { name: r.by }), t('handedBy')],
    signature: { before: t('signatureBefore'), word: 'Koeda', url: r.siteUrl },
    date: new Date(r.at),
    id: `${r.prefix ?? ''}G${r.number}`,
  };
  const text = [`*${title}*`, `${r.agency} · ${stamp}`, t('receiptPartner', { partner: r.partner }), '', ...r.lines.map((l) => `${label(l)} : ${l.quantity}`), `*${t('total')} : ${t('articles', { n: total })}*`, t('receivedBy', { name: r.by }), '', `${t('signatureBefore')} Koeda${r.siteUrl ? ` ${r.siteUrl}` : ''}`].join('\n');
  return (
    <>
      <div className="doc num print-doc">
        <div style={{ fontSize: 15, fontWeight: 700 }}>{title}</div>
        <div style={{ color: '#4e505c' }}>{r.agency} · {stamp}</div>
        <div style={{ margin: '12px 0' }}>
          {t('partner')} : <b>{r.partner}</b>
        </div>
        <table>
          <thead>
            <tr>
              <th>{t('cols.product')}</th>
              <th className="r">{t('quantity')}</th>
            </tr>
          </thead>
          <tbody>
            {r.lines.map((l, i) => (
              <tr key={i}>
                <td>{label(l)}</td>
                <td className="r">{l.quantity}</td>
              </tr>
            ))}
            <tr className="tot">
              <td>{t('total')}</td>
              <td className="r">{t('articles', { n: total })}</td>
            </tr>
          </tbody>
        </table>
        <div style={{ marginTop: 22, display: 'flex', justifyContent: 'space-between', color: '#4e505c' }}>
          <span>{t('receivedBy', { name: r.by })}</span>
          <span>{t('handedBy')}</span>
        </div>
        <div className="foot">
          <span>
            {t('signatureBefore')} {r.siteUrl ? <a className="klink" href={r.siteUrl} target="_blank" rel="noopener noreferrer">Koeda</a> : <b>Koeda</b>}
          </span>
        </div>
      </div>
      <div className="docacts" aria-disabled={!saved}>
        <a className="btn btn-primary" href={whatsapp ? `https://wa.me/${whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(text)}` : `https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" tabIndex={saved ? undefined : -1}>
          <HugeiconsIcon icon={WhatsappIcon} className="ico" />
          {ts('share')}
        </a>
        <button type="button" className="btn btn-secondary" disabled={!saved} onClick={() => void downloadPdf(doc)}>
          <HugeiconsIcon icon={Download04Icon} className="ico" />
          {ts('download')}
        </button>
        <button type="button" className="btn btn-secondary" disabled={!saved} onClick={() => window.print()}>
          <HugeiconsIcon icon={PrinterIcon} className="ico" />
          {ts('print')}
        </button>
      </div>
      {!saved && <div className="muted" style={{ fontSize: 12, marginTop: 6, textAlign: 'center' }}>{t('docsLater')}</div>}
    </>
  );
}
