import { InformationCircleIcon, Search01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { callingCode } from '@koeda/core';
import { schema } from '@koeda/db';
import { asc } from 'drizzle-orm';
import Link from 'next/link';
import { SearchField } from '@/components/chip-select';
import { getDb } from '@/lib/db';
import { requireAdmin } from '@/lib/guard';

const TABS = { countries: 'Pays', currencies: 'Devises', timezones: 'Fuseaux', payments: 'Moyens de paiement' } as const;
type Tab = keyof typeof TABS;
const country = (c: string) => new Intl.DisplayNames(['fr'], { type: 'region' }).of(c) ?? c;
const currency = (c: string) => new Intl.DisplayNames(['fr'], { type: 'currency' }).of(c) ?? c;

/** C-25 : référentiels (pays, devises, fuseaux, moyens de paiement) chargés dès le départ ; lecture. */
export default async function References({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string }> }) {
  const sp = await searchParams;
  await requireAdmin();
  const tab: Tab = sp.tab && sp.tab in TABS ? (sp.tab as Tab) : 'countries';
  const { db } = getDb();
  const [countries, currencies, zones, ops] = await Promise.all([
    db.select().from(schema.countries).orderBy(asc(schema.countries.code)),
    db.select().from(schema.currencies).orderBy(asc(schema.currencies.code)),
    db.select().from(schema.timezones).orderBy(asc(schema.timezones.id)),
    db.select().from(schema.mobileMoneyOperators).orderBy(asc(schema.mobileMoneyOperators.name)),
  ]);
  const dec = new Map(currencies.map((c) => [c.code, c.decimals]));
  const q = (sp.q ?? '').toLowerCase();
  const list = countries.filter((c) => !q || country(c.code).toLowerCase().includes(q) || c.code.toLowerCase().includes(q)).sort((a, b) => country(a.code).localeCompare(country(b.code), 'fr'));
  const count = { countries: countries.length, currencies: currencies.length, timezones: zones.length, payments: ops.length };
  return (
    <>
      <div className="tabs2">
        {(Object.keys(TABS) as Tab[]).map((k) => (
          <Link key={k} href={`/settings/references?tab=${k}`} aria-current={tab === k ? 'page' : undefined}>{TABS[k]} <span className="cnt">{count[k]}</span></Link>
        ))}
      </div>
      {tab === 'countries' && (
        <>
          <div className="toolbar"><SearchField placeholder="Rechercher un pays" icon={Search01Icon} /></div>
          <div className="card">
            <table className="tbl num">
              <thead><tr><th>Pays</th><th className="hm">Devise</th><th className="hm">Indicatif</th><th className="hm">Fuseau</th><th>Moyens de paiement</th></tr></thead>
              <tbody>
                {list.map((c) => {
                  const mm = ops.filter((o) => o.countryCode === c.code).map((o) => o.name);
                  return (
                    <tr key={c.code}>
                      <td><span className="cc">{c.code}</span> {country(c.code)}</td>
                      <td className="hm">{c.currencyCode} · {dec.get(c.currencyCode) ?? 0} déc.</td>
                      <td className="hm">+{callingCode(c.code)}</td>
                      <td className="hm">{zones.filter((z) => z.countryCode === c.code).map((z) => z.id).join(', ') || '—'}</td>
                      <td><span className="wrapc">{[...mm, 'carte'].join(', ')}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
      {tab === 'currencies' && (
        <div className="card">
          <table className="tbl num">
            <thead><tr><th>Devise</th><th>Code</th><th className="r">Décimales</th><th className="r hm">Pays</th></tr></thead>
            <tbody>{currencies.map((c) => <tr key={c.code}><td>{currency(c.code)}</td><td>{c.code}</td><td className="r">{c.decimals}</td><td className="r hm">{countries.filter((x) => x.currencyCode === c.code).length}</td></tr>)}</tbody>
          </table>
        </div>
      )}
      {tab === 'timezones' && (
        <div className="card">
          <table className="tbl num">
            <thead><tr><th>Fuseau</th><th>Pays</th></tr></thead>
            <tbody>{zones.map((z) => <tr key={z.id}><td>{z.id}</td><td><span className="cc">{z.countryCode}</span> {country(z.countryCode)}</td></tr>)}</tbody>
          </table>
        </div>
      )}
      {tab === 'payments' && (
        <div className="card">
          <table className="tbl num">
            <thead><tr><th>Moyen de paiement</th><th>Pays</th><th className="hm">Code KPay</th></tr></thead>
            <tbody>{ops.map((o) => <tr key={o.code}><td>{o.name}</td><td><span className="cc">{o.countryCode}</span> {country(o.countryCode)}</td><td className="hm">{o.code}</td></tr>)}</tbody>
          </table>
        </div>
      )}
      <div className="banner info" style={{ marginTop: 12 }}><HugeiconsIcon icon={InformationCircleIcon} className="ico ic-in" /> Ajouter un pays ne demande aucun code : devise ISO 4217, décimales, fuseau, indicatif et moyens de paiement suffisent (tables de référence).</div>
    </>
  );
}
