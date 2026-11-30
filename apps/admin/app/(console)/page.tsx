import { BubbleChatIcon, Briefcase01Icon, Cancel01Icon, Crown02Icon, HourglassIcon, Money03Icon, SafeDelivery01Icon, UserAdd01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import Link from 'next/link';
import { AlertList } from '@/components/topbar';
import { loadAlerts, loadOverview, PERIODS, type Period } from '@/lib/data';
import { change, fcfa } from '@/lib/format';

const LONG: Record<Period, string> = { today: "aujourd'hui", '7d': '7 derniers jours', '30d': '30 derniers jours', '12m': '12 derniers mois', all: 'depuis le lancement' };
const ago = (iso: string) => {
  const m = Math.max(1, Math.round((Date.now() - +new Date(iso)) / 60_000));
  return m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : `il y a ${Math.round(m / 1440)} j`;
};
const short = (iso: string) => new Intl.DateTimeFormat('fr', { day: 'numeric', month: 'short' }).format(new Date(iso));
const country = (c: string) => new Intl.DisplayNames(['fr'], { type: 'region' }).of(c) ?? c;

/** C-03 : indicateurs avec leur variation réelle, croissance, alertes, activité récente, pays. */
export default async function Overview({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const { p } = await searchParams;
  const period = (Object.keys(PERIODS).includes(p ?? '') ? p : '30d') as Period;
  const [d, alerts] = await Promise.all([loadOverview(period), loadAlerts()]);
  const k = d.kpis;
  const kpi = (icon: IconSvgElement, t: string, v: string, delta: string | null, up: boolean, href: string) => (
    <Link className="kpi2" href={href}>
      <div className="t"><i><HugeiconsIcon icon={icon} className="ico" style={{ width: 15, height: 15 }} /></i>{t}</div>
      <div className="v num">{v}</div>
      <div className={`d ${up ? 'up' : 'muted'} num`}>{delta ?? '—'}</div>
    </Link>
  );
  const sc = change(k.signups[0]!, k.signups[1]!);
  const rc = change(k.revenue[0]!, k.revenue[1]!);
  // Courbe : 640 × 150, axe à y = 150, sommet à y = 30.
  const max = Math.max(1, ...d.growth.map((g) => g.signed));
  const y = (n: number) => Math.round(150 - (n / max) * 120);
  const line = (key: 'signed' | 'paying') => d.growth.map((g, i) => `${i ? 'L' : 'M'}${i * 64} ${y(g[key])}`).join(' ');
  const last = d.growth.at(-1)!;
  const top = d.countries[0]?.[1] ?? 1;
  const feed = { signup: [UserAdd01Icon, undefined, 'Nouvelle agence'], paid: [Money03Icon, 'success', 'Paiement reçu'], failed: [Cancel01Icon, 'danger', 'Paiement échoué'], support: [BubbleChatIcon, 'info', 'Support'] } as const;
  const today = new Intl.DateTimeFormat('fr', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb">Pilotage</div>
          <h1>Vue d&apos;ensemble</h1>
          <div className="sub">{today.charAt(0).toUpperCase() + today.slice(1)} · {LONG[period]}{period !== 'all' ? ', comparés à la période précédente' : ''}</div>
        </div>
        <div className="acts">
          <span className="seg2" role="group" aria-label="Période">
            {(Object.keys(PERIODS) as Period[]).map((x) => (
              <Link key={x} href={`/?p=${x}`} className={x === period ? 'on2' : undefined} aria-current={x === period ? 'true' : undefined}>{PERIODS[x]}</Link>
            ))}
          </span>
        </div>
      </div>
      <div className="kpis k6">
        {kpi(UserAdd01Icon, 'Inscriptions', String(k.signups[0]), sc ? `${sc} · ${k.signups[1]} avant` : `${k.signups[1]} avant`, !!sc?.startsWith('▲'), '/agencies')}
        {kpi(Briefcase01Icon, 'Agences actives', String(k.active), '5 commandes en 7 j', false, '/agencies?status=active')}
        {kpi(HourglassIcon, 'Essais en cours', String(k.trials), null, false, '/agencies?status=trial')}
        {kpi(Crown02Icon, 'Abonnés payants', String(k.paying), null, false, '/billing')}
        {kpi(Money03Icon, 'Revenu encaissé', fcfa(k.revenue[0]!), `${rc ? `${rc} · ` : ''}paiements réussis seulement`, !!rc?.startsWith('▲'), '/billing?tab=payments')}
        {kpi(SafeDelivery01Icon, 'Commandes livrées', new Intl.NumberFormat('fr').format(k.delivered[0]!), 'par toutes les agences', false, '/agencies')}
      </div>
      <div className="lgrid" style={{ marginTop: 16 }}>
        <div className="card">
          <div className="card-h"><h3>Croissance</h3><Link className="link" href="/analytics" style={{ fontSize: 13 }}>Analytique</Link></div>
          <div style={{ padding: '12px 16px 14px' }}>
            <svg viewBox="0 0 640 180" style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label="Agences inscrites et abonnées payantes">
              <defs>
                <linearGradient id="cg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--accent)" stopOpacity=".22" /><stop offset="1" stopColor="var(--accent)" stopOpacity="0" /></linearGradient>
              </defs>
              <g stroke="var(--border)"><line x1="0" y1="150" x2="640" y2="150" /><line x1="0" y1="100" x2="640" y2="100" strokeDasharray="3 4" /><line x1="0" y1="50" x2="640" y2="50" strokeDasharray="3 4" /></g>
              <path d={`${line('signed')} L640 150 L0 150Z`} fill="url(#cg1)" />
              <path d={line('signed')} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" />
              <path d={line('paying')} fill="none" stroke="var(--success)" strokeWidth="2" strokeDasharray="5 4" />
              <circle cx="640" cy={y(last.signed)} r="4" fill="var(--accent)" />
              <g fontSize="10" fill="var(--text-muted)"><text x="0" y="168">{short(d.growth[0]!.at)}</text><text x="300" y="168">{short(d.growth[5]!.at)}</text><text x="600" y="168">{short(last.at)}</text></g>
            </svg>
            <div className="legend"><span><i style={{ background: 'var(--accent)' }} />Inscrites · {last.signed}</span><span><i style={{ background: 'var(--success)' }} />Abonnées payantes · {last.paying}</span></div>
          </div>
        </div>
        <div className="card">
          <div className="card-h"><h3>Alertes à traiter</h3>{alerts.length > 0 && <span className="cnt red" style={{ margin: 0 }}>{alerts.length}</span>}</div>
          <AlertList alerts={alerts} />
        </div>
      </div>
      <div className="lgrid" style={{ marginTop: 16 }}>
        <div className="card">
          <div className="card-h"><h3>Activité récente</h3><Link className="link" href="/journal" style={{ fontSize: 13 }}>Journal</Link></div>
          <div className="feed2">
            {d.recent.map((r, i) => {
              const [icon, tone, label] = feed[r.kind];
              return (
                <div key={i}>
                  <span className="fi" style={tone ? { background: `var(--${tone}-soft)`, color: `var(--${tone}-text)` } : undefined}><HugeiconsIcon icon={icon} className="ico" style={{ width: 15, height: 15 }} /></span>
                  <div className="grow">
                    <b>{label}</b> · <Link href={`/agencies/${r.agencyId}`}>{r.agency}</Link>{r.title && ` · ${r.kind === 'signup' ? country(r.title) : r.title}`}
                    <div className="muted num">{[r.sub, ago(r.at)].filter(Boolean).join(' · ')}</div>
                  </div>
                </div>
              );
            })}
            {!d.recent.length && <p className="muted" style={{ padding: '12px 16px', margin: 0 }}>Aucune activité pour le moment.</p>}
          </div>
        </div>
        <div className="card">
          <div className="card-h"><h3>Pays</h3><span className="cap" style={{ margin: 0 }}>agences inscrites</span></div>
          <div style={{ padding: '12px 16px' }}>
            {d.countries.map(([c, n]) => (
              <div key={c} className="hbar"><span className="lb"><span className="cc">{c}</span>{country(c)}</span><span className="bw"><i style={{ width: `${Math.round((n / top) * 100)}%` }} /></span><b className="num">{n}</b></div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
