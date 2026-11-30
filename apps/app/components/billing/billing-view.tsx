'use client';
import { DURATIONS, nationalPhone, PLAN_LIMITS, planPrice, planRank, PLANS, type Duration, type Plan } from '@koeda/core';
import { CreditCardIcon, Download04Icon, SecurityCheckIcon, Tick02Icon, WhatsappIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import type { BillingData, BillingPayment } from '@/lib/billing';
import { Dialog } from '../form/dialog';
import { Banner } from '../form/fields';
import { downloadPdf } from '../money/pdf';
import { CopyButton } from '../network/copy-button';
import { api } from '../team/api';
import { BillSwitch, PlanCard, useMoney } from './plans';

type Props = { data: BillingData; agency: { name: string; city: string }; appUrl: string; siteUrl: string | null };

/** Paramètres · Abonnement (A-38) : formule actuelle, formules, parrainage, paiements et factures. */
export function BillingView({ data, agency, appUrl, siteUrl }: Props) {
  const t = useTranslations('billing');
  const locale = useLocale();
  const q = useSearchParams();
  const money = useMoney(data.currency);
  const [yearly, setYearly] = useState(q.get('yearly') !== '0');
  // « Voir tout ce qui est inclus » : ouvert ou fermé ensemble, pour comparer les formules (décision du porteur du 23/11).
  const [inclOpen, setInclOpen] = useState(false);
  const askPlan = PLANS.find((p) => p === q.get('plan'));
  const [pay, setPay] = useState<{ plan: Plan; resume?: string } | null>(askPlan ? { plan: askPlan } : q.get('payment') ? { plan: data.state.plan, resume: q.get('payment')! } : null);
  const s = data.state;
  const date = (ms: number | string) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(ms));
  const lim = PLAN_LIMITS[s.plan];
  const link = `${appUrl}/signup?ref=${data.code}`;
  const tone = s.status === 'active' ? 'ok' : s.status === 'trial' ? 'warn' : 'err';

  return (
    <>
      {q.get('limit') && <Banner tone="info">{t('limit')}</Banner>}
      <div className="sec" style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 240 }}>
          <div className="cap">{t('current')}</div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 4, flexWrap: 'wrap' }}>
            <b style={{ fontSize: 20 }}>{`${t(`plans.${s.plan}`)} · ${t(`status.${s.status}`)}`}</b>
            {s.status !== 'blocked' && <span className={`st ${tone}`}>{s.status === 'grace' ? t('graceLeft', { n: Math.max(1, 7 + s.daysLeft) }) : t('daysLeft', { n: Math.max(0, s.daysLeft) })}</span>}
          </div>
          <div className="muted num" style={{ fontSize: 13 }}>
            {t('summary', { date: date(s.endsAt), drivers: data.usage.drivers, maxDrivers: lim.drivers ?? t('unlimited'), users: data.usage.users, maxUsers: lim.users ?? t('unlimited') })}
            {data.nextPlan && ` · ${t('nextPlan', { plan: t(`plans.${data.nextPlan}`), date: date(s.endsAt) })}`}
          </div>
          <div className="num" style={{ fontSize: 13, marginTop: 6 }}>
            {t.rich('next', { monthly: money(Math.round(planPrice(data.prices[s.plan], 12) / 12)), yearly: money(planPrice(data.prices[s.plan], 12)), b: (c) => <b>{c}</b> })}
          </div>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setPay({ plan: s.plan })}>{t('choose')}</button>
      </div>

      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '4px 0 12px', flexWrap: 'wrap', gap: 8 }}>
          <b>{t('formulas')}</b>
          <BillSwitch yearly={yearly} onChange={setYearly} />
        </div>
        <div className="plans">
          {PLANS.map((p) => (
            <PlanCard
              key={p}
              plan={p}
              monthly={data.prices[p]}
              currency={data.currency}
              yearly={yearly}
              variant={p === 'pro' ? 'rec' : undefined}
              features="incl"
              inclOpen={inclOpen}
              onToggleIncl={() => setInclOpen((v) => !v)}
              head={
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <b>{t(`plans.${p}`)}</b>
                  {p === 'pro' && <span className="pill2" style={{ background: 'var(--accent)', color: 'var(--surface)' }}>{t('recommended')}</span>}
                </div>
              }
              action={
                <button type="button" className={`btn btn-block ${p === 'pro' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setPay({ plan: p })}>
                  {p === 'pro' ? t('choosePlan', { plan: t('plans.pro') }) : t('chooseShort')}
                </button>
              }
            />
          ))}
        </div>
      </div>

      <div className="sec">
        <h3>{t('referral.title')}</h3>
        <div className="sd">{t('referral.help')}</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <div className="input" style={{ flex: 1, minWidth: 220, background: 'var(--bg-subtle)' }}>
            <input readOnly value={link} aria-label={t('referral.title')} onFocus={(e) => e.target.select()} />
          </div>
          <CopyButton value={link} />
          <a className="btn btn-secondary btn-sm" href={`https://wa.me/?text=${encodeURIComponent(t('referral.shareText', { link }))}`} target="_blank" rel="noopener noreferrer">
            <HugeiconsIcon icon={WhatsappIcon} className="ico" />
            {t('referral.share')}
          </a>
        </div>
        <div className="muted num" style={{ fontSize: 13, marginTop: 10 }}>{t('referral.stats', data.referral)}</div>
      </div>

      <div className="sec">
        <h3 style={{ marginBottom: 8 }}>{t('history.title')}</h3>
        {data.payments.length ? (
          data.payments.map((x) => <PaymentRow key={x.id} x={x} data={data} agency={agency} siteUrl={siteUrl} onResume={() => setPay({ plan: x.plan, resume: x.id })} />)
        ) : (
          <div className="muted" style={{ fontSize: 13 }}>{t('history.empty')}</div>
        )}
      </div>
      {pay && <PayDialog key={pay.resume ?? pay.plan} plan={pay.plan} resume={pay.resume} yearly={yearly} data={data} onClose={() => setPay(null)} />}
    </>
  );
}

function PaymentRow({ x, data, agency, siteUrl, onResume }: { x: BillingPayment; data: BillingData; agency: Props['agency']; siteUrl: string | null; onResume: () => void }) {
  const t = useTranslations('billing');
  const locale = useLocale();
  const money = useMoney(data.currency);
  const date = (iso: string) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso));
  const tone = { succeeded: 'ok', failed: 'err', cancelled: 'err' }[x.status] ?? 'warn';

  function pdf(inv: NonNullable<BillingPayment['invoice']>) {
    const v = inv.snapshot;
    void downloadPdf({
      fileName: `${t('doc.file')}-${inv.number}.pdf`,
      title: t('doc.title'),
      subtitle: t('doc.subtitle', { number: inv.number, date: date(v.paidAt) }),
      agency: 'Koeda',
      lines: [t('doc.billed', { agency: v.agency.name || agency.name, city: v.agency.city || agency.city }), t('doc.until', { date: date(v.until) }), t('doc.method', { method: t(`pay.${v.method}`), reference: v.reference })],
      table: { head: [t('history.title'), t('doc.amount')], body: [[t('doc.line', { plan: t(`plans.${v.plan}`), months: v.months }), money(v.amount)]], right: [1] },
      totals: [{ label: t('doc.total'), value: money(v.amount), strong: true }],
      signature: { before: t('doc.signatureBefore'), word: 'Koeda', url: siteUrl },
      date: new Date(v.paidAt),
      id: inv.number,
    });
  }

  return (
    <div className="sumrow num" style={{ alignItems: 'center', borderTop: '1px solid var(--border)', padding: '10px 0' }}>
      <span style={{ minWidth: 0 }}>
        <b>{t('history.line', { plan: t(`plans.${x.plan}`), months: x.months })}</b>
        <span className="muted" style={{ display: 'block', fontSize: 12 }}>
          {date(x.at)}
          {x.invoice && ` · ${t('history.invoice', { number: x.invoice.number })}`}
        </span>
      </span>
      <span style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
        <b>{money(x.amount)}</b>
        <span className={`st ${tone}`}>{t(`history.st.${x.status}`)}</span>
        {x.invoice && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => pdf(x.invoice!)}>
            <HugeiconsIcon icon={Download04Icon} className="ico" />
            {t('history.pdf')}
          </button>
        )}
        {x.status === 'pending' && <button type="button" className="btn btn-secondary btn-sm" onClick={onResume}>{t('history.resume')}</button>}
      </span>
    </div>
  );
}

type Step = 'duration' | 'pay' | 'wait' | 'done' | 'failed';

/** Paiement en 4 étapes (A-39) : le montant affiché est indicatif, le serveur le recalcule ; seul KPay confirme. */
function PayDialog({ plan, resume, yearly, data, onClose }: { plan: Plan; resume?: string; yearly: boolean; data: BillingData; onClose: () => void }) {
  const t = useTranslations('billing');
  const tf = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const id = useId();
  const money = useMoney(data.currency);
  const [step, setStep] = useState<Step>(resume ? 'wait' : 'duration');
  const [months, setMonths] = useState<Duration>(yearly ? 12 : 1);
  const [method, setMethod] = useState(data.methods[0]!);
  const [phone, setPhone] = useState(data.phone ? nationalPhone(data.phone) : '');
  const [payment, setPayment] = useState(resume ?? null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const requestId = useRef(crypto.randomUUID());
  const s = data.state;
  const amount = planPrice(data.prices[plan], months);
  const full = data.prices[plan] * months;
  const date = (ms: number) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(ms));
  const change = s.status === 'active' && plan !== s.plan ? (planRank(plan) > planRank(s.plan) ? t('pay.upgradeNote') : t('pay.downgradeNote', { date: date(s.endsAt) })) : null;

  // Attente : relecture toutes les 5 s (le serveur interroge KPay) ; le webhook rafraîchit aussi l'écran en direct.
  useEffect(() => {
    if (step !== 'wait' || !payment) return;
    let live = true;
    const check = async () => {
      const r = await api<{ status: string }>(`/api/billing/payments/${payment}`, 'GET');
      if (!live || !r.ok) return;
      if (r.data.status === 'succeeded') {
        setStep('done');
        router.refresh();
      } else if (r.data.status === 'failed' || r.data.status === 'cancelled') setStep('failed');
    };
    void check();
    const timer = setInterval(check, 5000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [step, payment, router]);

  async function submit() {
    setBusy(true);
    setError(null);
    const r = await api<{ id: string; status: string; paymentUrl?: string | null }>('/api/billing/pay', 'POST', { plan, months, method, phone: method === 'card' || method === 'checkout' ? undefined : phone, clientRequestId: requestId.current });
    setBusy(false);
    if (!r.ok) {
      requestId.current = crypto.randomUUID();
      return setError(r.code === 'kpay_unavailable' ? t('pay.unavailable') : r.field === 'phone' ? tf('fields.phoneErrors.invalid') : r.code === 'kpay_refused' ? t('pay.failed') : tf('errors.generic'));
    }
    setPayment(r.data.id);
    if (r.data.paymentUrl) {
      setStep('wait');
      window.location.assign(r.data.paymentUrl);
      return;
    }
    setStep('wait');
  }

  const stepIndex = { duration: 1, pay: 2, wait: 2, failed: 2, done: 3 }[step];
  const labels = ['plan', 'duration', 'pay', 'done'] as const;
  const invoice = data.payments.find((x) => x.id === payment)?.invoice;
  const footer =
    step === 'duration' ? (
      <>
        <button type="button" className="btn btn-secondary" onClick={onClose}>{t('pay.back')}</button>
        <button type="button" className="btn btn-primary" onClick={() => setStep('pay')}>{t('pay.next')}</button>
      </>
    ) : step === 'pay' ? (
      <>
        <button type="button" className="btn btn-secondary" onClick={() => setStep('duration')}>{t('pay.back')}</button>
        <button type="button" className="btn btn-primary" disabled={busy || (method !== 'card' && method !== 'checkout' && !phone.trim())} onClick={submit}>{t('pay.payBtn', { amount: money(amount) })}</button>
      </>
    ) : step === 'failed' ? (
      <>
        <button type="button" className="btn btn-secondary" onClick={onClose}>{t('pay.close')}</button>
        <button type="button" className="btn btn-primary" onClick={() => { requestId.current = crypto.randomUUID(); setStep('pay'); }}>{t('pay.retry')}</button>
      </>
    ) : (
      <button type="button" className="btn btn-secondary" onClick={onClose}>{t('pay.close')}</button>
    );

  return (
    <Dialog open onClose={onClose} title={t('pay.title')} footer={footer}>
      <div className="stepper">
        {labels.map((l, i) => (
          <span key={l} style={{ display: 'contents' }}>
            {i > 0 && <span className="stp-sep" />}
            <span className={`stp ${i < stepIndex || step === 'done' ? 'done' : i === stepIndex ? 'cur' : ''}`}>
              <i>{i < stepIndex || step === 'done' ? <HugeiconsIcon icon={Tick02Icon} className="ico" /> : i + 1}</i>
              {t(`pay.steps.${l}`)}
            </span>
          </span>
        ))}
      </div>
      <div className="obj num" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span>
          {t(`plans.${plan}`)} · {t('pay.months', { n: months })} {months === 12 && <span className="save">−20 %</span>}
        </span>
        <span style={{ textAlign: 'right' }}>
          <b>{money(amount)}</b>
          {months === 12 && <div className="was" style={{ justifyContent: 'flex-end' }}><s>{money(full)}</s></div>}
        </span>
      </div>
      {error && <Banner tone="err">{error}</Banner>}
      {step === 'duration' && (
        <>
          <div className="seg2" role="radiogroup" aria-label={t('pay.steps.duration')}>
            {DURATIONS.map((d) => (
              <label key={d}>
                <input type="radio" name={`${id}-m`} checked={months === d} onChange={() => setMonths(d)} />
                {t('pay.months', { n: d })}
              </label>
            ))}
          </div>
          {change && <p className="muted" style={{ fontSize: 13, marginTop: 12 }}>{change}</p>}
        </>
      )}
      {step === 'pay' && (
        <>
          <div className="lbl" style={{ margin: '4px 0 8px' }}>{t('pay.method')}</div>
          <div style={{ display: 'grid', gap: 8 }}>
            {data.methods.map((mth) => (
              <label key={mth} className="choice">
                <input type="radio" name={`${id}-p`} checked={method === mth} onChange={() => setMethod(mth)} />
                <span style={{ flex: 1 }}>{t(`pay.${mth}`)}</span>
                {(mth === 'card' || mth === 'checkout') && <HugeiconsIcon icon={CreditCardIcon} className="ico" />}
              </label>
            ))}
          </div>
          {method === 'card' || method === 'checkout' ? (
            <p className="muted" style={{ fontSize: 13, marginTop: 10 }}>{t(method === 'card' ? 'pay.cardNote' : 'pay.checkoutNote')}</p>
          ) : (
            <div className="field" style={{ marginTop: 12 }}>
              <label htmlFor={`${id}-ph`}>{t('pay.phone')}</label>
              <div className="input"><input id={`${id}-ph`} className="num" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
            </div>
          )}
          <p className="muted" style={{ fontSize: 12, textAlign: 'center', margin: '12px 0 0' }}>
            <HugeiconsIcon icon={SecurityCheckIcon} className="ico" style={{ width: 14, height: 14, display: 'inline-block', verticalAlign: '-2px' }} /> {t('pay.secure')}
          </p>
        </>
      )}
      {step === 'wait' && (
        <div style={{ textAlign: 'center', padding: '8px 0' }} role="status">
          <span className="spin" style={{ width: 28, height: 28, borderWidth: 3 }} />
          <b style={{ display: 'block', marginTop: 8 }}>{t('pay.waiting')}</b>
          <span className="muted" style={{ fontSize: 13 }}>{t('pay.waitingHelp')}</span>
        </div>
      )}
      {step === 'done' && (
        <Banner tone="ok">
          {t('pay.success', { plan: t(`plans.${data.state.plan}`), date: date(data.state.endsAt) })} {invoice && t('pay.invoiceReady', { number: invoice.number })}
        </Banner>
      )}
      {step === 'failed' && <Banner tone="err">{t('pay.failed')}</Banner>}
    </Dialog>
  );
}
