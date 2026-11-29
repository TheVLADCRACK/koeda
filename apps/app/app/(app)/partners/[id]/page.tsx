import { can, formatMoney, partnerRates } from '@koeda/core';
import { Edit02Icon, Invoice01Icon, MoneySend01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLocale } from 'next-intl/server';
import { PayoutNumber } from '@/components/money/operator';
import { PartnerAccessCard } from '@/components/partner/agency-access';
import { schema } from '@koeda/db';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { partnerBalances } from '@/lib/balances';
import { inAgency } from '@/lib/membership';
import { currencyDecimals, listPartners, partnerStats } from '@/lib/network-data';
import { requirePagePermission } from '@/lib/page-guard';

/** Fiche partenaire (A-20). Les onglets Commandes, Relevés, Reversements, Stock arrivent avec leurs lots. */
export default async function PartnerPage({ params }: { params: Promise<{ id: string }> }) {
  const { session, m, actor } = await requirePagePermission('partners.view');
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [p] = await listPartners(m, session.user.id, id);
  if (!p) notFound();
  const t = await getTranslations('partners');
  const tn = await getTranslations('network');
  const locale = await getLocale();
  // Indicateurs et solde : droit « Statistiques et soldes » (CDC § 8.2.2, § 8.7).
  const stats = can(actor, 'partners.stats')
    ? {
        s: (await partnerStats(m, session.user.id))[p.id] ?? { received: 0, delivered: 0, failed: 0, cancelledAfterLaunch: 0, launched: 0, fees: 0 },
        balance: (await inAgency(m.agency.id, session.user.id, (tx) => partnerBalances(tx, m.agency.id, undefined, [p.id], m.agency.timezone))).get(p.id) ?? 0,
        decimals: await currencyDecimals(m.agency.currencyCode),
      }
    : null;
  const money = (n: number) => formatMoney(n, m.agency.currencyCode, stats?.decimals ?? 0, locale);
  const pct = (r: number | null) => (r === null ? '—' : new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(r));
  const rates = stats && partnerRates(stats.s);
  // Espace partenaire (CDC § 7.5) : accès actif, invitation en attente ou aucun.
  const access = await inAgency(m.agency.id, session.user.id, async (tx) => {
    const [link] = await tx.select({ id: schema.partnerLinks.id }).from(schema.partnerLinks).where(eq(schema.partnerLinks.partnerId, p.id));
    if (link) return 'active' as const;
    const pi = schema.partnerInvitations;
    const [inv] = await tx.select({ id: pi.id }).from(pi).where(and(eq(pi.partnerId, p.id), isNull(pi.acceptedAt), isNull(pi.revokedAt), gt(pi.expiresAt, new Date())));
    return inv ? ('invited' as const) : ('none' as const);
  });
  const decimals = stats?.decimals ?? (await currencyDecimals(m.agency.currencyCode));
  const storage = p.storage ? formatMoney(Math.round(Number(p.storage.fee) * 10 ** decimals), m.agency.currencyCode, decimals, locale) : null;
  const initials = p.displayName.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');
  return (
    <>
      <div className="pgh">
        <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
          <span className="avatar" style={{ width: 48, height: 48, fontSize: 16 }}>{initials}</span>
          <div>
            <div className="crumb"><Link href="/partners">{tn('section')} / {tn('partners')}</Link></div>
            <h1>{p.displayName}</h1>
            <div className="sub" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
              <span className="pill2">{t(`types.${p.type}` as never)}</span>
              {p.stockEnabled && <span className="pill2">{t('stockActive')}</span>}
              <span className={`st${p.status === 'active' ? ' ok' : p.status === 'suspended' ? ' warn' : ''}`}>{t(`statuses.${p.status}` as never)}</span>
            </div>
          </div>
        </div>
        <div className="acts">
          {can(actor, 'partners.edit') && (
            <Link className="btn btn-secondary btn-sm" href={`/partners/${p.id}/edit`}>
              <HugeiconsIcon icon={Edit02Icon} className="ico" />
              {t('edit')}
            </Link>
          )}
          {can(actor, 'payouts.view') && (
            <Link className="btn btn-primary btn-sm" href={`/statements?partner=${p.id}`}>
              <HugeiconsIcon icon={Invoice01Icon} className="ico" />
              {t('statementToday')}
            </Link>
          )}
        </div>
      </div>
      <div className="tabs2" role="tablist">
        <span className="act" role="tab" aria-selected="true">{t('tabs.overview')}</span>
        <Link href={`/orders/archives?partner=${p.id}`} role="tab">{t('tabs.orders')}</Link>
        <Link href={`/statements?partner=${p.id}`} role="tab">{t('tabs.statements')}</Link>
        {can(actor, 'payouts.view') && <Link href={`/payouts?partner=${p.id}`} role="tab">{t('tabs.payouts')}</Link>}
        {p.stockEnabled && can(actor, 'stock.view') && <Link href={`/stock?partner=${p.id}`} role="tab">{t('tabs.stock')}</Link>}
      </div>
      {stats && rates && (
        <div className="kpis">
          <div className="kpi2"><div className="t">{t('delivered30')}</div><div className="v num">{stats.s.delivered}</div></div>
          <div className="kpi2"><div className="t">{t('deliveryRate')}</div><div className="v num">{pct(rates.deliveryRate)}</div><div className="d muted num">{t('deliveredOf', { n: stats.s.launched })}</div></div>
          <div className="kpi2"><div className="t">{t('failureRate')}</div><div className="v num">{pct(rates.failureRate)}</div></div>
          <div className="kpi2"><div className="t">{t('fees')}</div><div className="v num">{money(stats.s.fees)}</div></div>
        </div>
      )}
      <div className="lgrid" style={{ marginTop: 16 }}>
        <div>
          <div className="sec">
            <h3>{t('payoutNumbers')}</h3>
            <div className="sd">{t('payoutNumbersHelp')}</div>
            {p.payouts.map((n, i) => (
              <div key={i} style={{ marginTop: i ? 8 : 0 }}>
                <PayoutNumber code={n.operatorCode ?? ''} operator={n.operatorName} number={n.number} holder={n.holderName ?? p.displayName} caption={i === 0 ? `${n.operatorName} · ${t('default')}` : n.operatorName} copyLabel={t('copy')} />
              </div>
            ))}
          </div>
          <div className="sec">
            <h3>{t('agreement')}</h3>
            <div className="sd">{t('agreementHelp')}</div>
            <div className="rowx">
              <div className="grow">{t('storage')}<div className="muted">{t('storageHelp')}</div></div>
              <b className="num">{storage ? t('perMonth', { amount: storage }) : t('noStorage')}</b>
            </div>
            <div className="rowx">
              <div className="grow">{t('frequency')}<div className="muted">{t('frequencyHelp')}</div></div>
              <b>{t(`frequencies.${p.payoutFrequency}` as never)}</b>
            </div>
            <div className="rowx">
              <div className="grow">{t('stockEnabled')}</div>
              <span className={`tgl${p.stockEnabled ? ' on' : ''}`} style={{ cursor: 'default' }} aria-hidden="true" />
            </div>
          </div>
        </div>
        <div>
          {stats && (
            <div className="sec">
              <div className="cap">{stats.balance < 0 ? t('balanceDue') : t('balanceToPay')}</div>
              <div className="bigamt num" style={{ marginTop: 4, color: stats.balance < 0 ? 'var(--danger-text)' : undefined }}>{money(Math.abs(stats.balance))}</div>
              <div className="muted num" style={{ fontSize: 13, marginBottom: 14 }}>{t('balanceHelp')}</div>
              {can(actor, 'payouts.view') && stats.balance > 0 && (
                <Link className="btn btn-primary btn-block" href={`/payouts?partner=${p.id}`}>
                  <HugeiconsIcon icon={MoneySend01Icon} className="ico" />
                  {t('markPaid')}
                </Link>
              )}
            </div>
          )}
          <div className="sec">
            <h3>{t('notesTitle')}</h3>
            <div className="sd">{t('notesHelp')}</div>
            <div className="ta" style={{ minHeight: 84, whiteSpace: 'pre-wrap' }}>{p.notes || <span className="muted">{t('noNotes')}</span>}</div>
          </div>
          {p.status === 'active' && <PartnerAccessCard partnerId={p.id} partner={p.displayName} agency={m.agency.name} state={access} canEdit={can(actor, 'partners.edit')} />}
        </div>
      </div>
    </>
  );
}
