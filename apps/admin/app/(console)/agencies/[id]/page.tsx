import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AddNote, OfferDays, Suspension } from '@/components/agency-actions';
import { loadAgency, STATUS_LABEL } from '@/lib/data';
import { change, date, dateTime, fcfa, PAY_STATUS, PLAN, TONE } from '@/lib/format';
import { requireAdmin } from '@/lib/guard';

const TABS = { info: 'Informations', activity: 'Activité', subscription: 'Abonnement', payments: 'Paiements', history: 'Historique' } as const;
type Tab = keyof typeof TABS;
const mask = (p: string | null) => (p ? `${p.slice(0, 6)} •• •• ${p.slice(-2)}` : '—');

/** Fiche agence (C-06 à C-10) : chiffres agrégés uniquement, jamais le détail des commandes ni des clients finaux. */
export default async function AgencyPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const [{ id }, { tab: t }] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const admin = await requireAdmin();
  const a = await loadAgency(id);
  if (!a) notFound();
  const tab: Tab = t && t in TABS ? (t as Tab) : 'info';
  const isSuper = admin.role === 'super_admin';
  const kv = (rows: [string, React.ReactNode][]) => (
    <dl className="kv">
      {rows.map(([k, v]) => (
        <div key={k} style={{ display: 'contents' }}>
          <dt className="muted">{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
  const max = Math.max(1, ...a.activity.perDay.map((x) => x.n));
  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb"><Link className="link" href="/agencies">Agences</Link> / {a.name}</div>
          <h1 style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <span className="ag-logo" aria-hidden="true">{a.prefix}</span>
            {a.name}
            <span className="pill2">{PLAN[a.plan]}</span>
            <span className={`st ${TONE[a.status]}`}>{STATUS_LABEL[a.status]}{a.endsAt && a.status !== 'suspended' ? ` jusqu'au ${date(a.endsAt, { day: 'numeric', month: 'long' })}` : ''}</span>
          </h1>
          <p className="sub">{a.city} · {a.country} · {a.currency} · inscrite le {date(a.createdAt, { day: 'numeric', month: 'long', year: 'numeric' })}</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {a.owner.whatsapp && <a className="btn btn-secondary btn-sm" href={`https://wa.me/${a.owner.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
          {isSuper && <OfferDays agencies={[{ id: a.id, name: a.name, endsAt: a.endsAt }]} />}
        </div>
      </div>
      {a.suspension && <div className="banner err" role="status"><span>Agence suspendue depuis le {date(a.suspension.at)} · « {a.suspension.reason} »</span></div>}
      <div className="tabs2">
        {(Object.keys(TABS) as Tab[]).map((k) => (
          <Link key={k} href={`/agencies/${a.id}?tab=${k}`} aria-current={tab === k ? 'page' : undefined}>{TABS[k]}</Link>
        ))}
      </div>

      {tab === 'info' && (
        <div className="money-grid">
          <div className="stack-16">
            <section className="card card-b">
              <h2 style={{ marginTop: 0 }}>Identité</h2>
              {kv([
                ['Propriétaire', a.owner.name ?? '—'],
                ['E-mail', a.owner.email ?? '—'],
                ['Téléphone', <span className="num" key="p">{mask(a.owner.phone)}</span>],
                ['WhatsApp', <span className="num" key="w">{mask(a.owner.whatsapp)}{a.owner.marketing ? ' · accepte les annonces' : ''}</span>],
                ['Pays, devise, fuseau', `${a.country} · ${a.currency} · ${a.timezone}`],
                ['Langue', a.owner.locale === 'en' ? 'Anglais' : 'Français'],
                ['Inscription', `${date(a.createdAt, { day: 'numeric', month: 'long', year: 'numeric' })}${a.source ? ` · parrainage (${a.source})` : ''}`],
              ])}
            </section>
            <section className="card card-b">
              <h2 style={{ marginTop: 0 }}>Réponses d&apos;onboarding</h2>
              {a.answers.length ? kv(a.answers.map((x) => [x.question, x.answer])) : <p className="muted">Pas encore de réponses.</p>}
            </section>
          </div>
          <div className="stack-16">
            <section className="card card-b">
              <h2 style={{ marginTop: 0 }}>Notes internes <span className="muted" style={{ fontSize: 12, fontWeight: 400 }}>invisibles de l&apos;agence</span></h2>
              {a.notes.map((n) => (
                <div key={n.id} style={{ borderTop: '1px solid var(--border)', padding: '8px 0' }}>
                  <div className="muted" style={{ fontSize: 12 }}>{n.authorName} · {date(n.createdAt, { day: 'numeric', month: 'short' })}</div>
                  <div style={{ whiteSpace: 'pre-wrap' }}>{n.text}</div>
                </div>
              ))}
              <AddNote agencyId={a.id} />
            </section>
            {isSuper && (
              <section className="card card-b">
                <h2 style={{ marginTop: 0 }}>Actions</h2>
                <Suspension agencyId={a.id} name={a.name} suspended={!!a.suspension} />
              </section>
            )}
          </div>
        </div>
      )}

      {tab === 'activity' && (
        <>
          <div className="kpis">
            <div className="kpi2"><div className="t">Commandes lancées · 7 j</div><div className="v num">{a.activity.launched7}</div><div className="d muted num">{change(a.activity.launched7, a.activity.launchedPrev7) ?? '—'} vs 7 j avant</div></div>
            <div className="kpi2"><div className="t">Livrées · 7 j</div><div className="v num">{a.activity.delivered7}</div><div className="d muted num">{a.activity.launched7 ? `${Math.round((a.activity.delivered7 / a.activity.launched7) * 100)} % des lancées` : '—'}</div></div>
            <div className="kpi2"><div className="t">Commandes lancées · 30 j</div><div className="v num">{a.activity.launched30}</div></div>
            <div className="kpi2"><div className="t">Livreurs actifs</div><div className="v num">{a.activity.drivers}</div></div>
          </div>
          <div className="money-grid">
            <section className="card card-b">
              <h2 style={{ marginTop: 0 }}>Commandes lancées par jour · 30 jours</h2>
              {a.activity.perDay.length ? (
                <svg viewBox={`0 0 ${a.activity.perDay.length * 12} 100`} role="img" aria-label="Commandes lancées par jour" style={{ width: '100%', height: 120 }} preserveAspectRatio="none">
                  {a.activity.perDay.map((x, i) => (
                    <rect key={x.d} x={i * 12 + 2} y={100 - (x.n / max) * 96} width="8" height={(x.n / max) * 96} rx="2" fill="var(--accent)"><title>{`${x.d} : ${x.n}`}</title></rect>
                  ))}
                </svg>
              ) : (
                <p className="muted">Pas encore de commande lancée.</p>
              )}
            </section>
            <section className="card card-b">
              <h2 style={{ marginTop: 0 }}>Équipe et usage</h2>
              {kv([
                ['Utilisateurs du back-office', String(a.activity.users)],
                ['Partenaires', `${a.activity.partners} · dont ${a.activity.connectedPartners} connectés à l'espace partenaire`],
                ['Dernière connexion du propriétaire', a.owner.lastLogin ? dateTime(a.owner.lastLogin) : '—'],
              ])}
              <p className="muted" style={{ fontSize: 12 }}>Chiffres agrégés uniquement. Le détail des commandes, des clients finaux et des partenaires reste privé.</p>
            </section>
          </div>
        </>
      )}

      {tab === 'subscription' && (
        <div className="money-grid">
          <section className="card card-b">
            <h2 style={{ marginTop: 0 }}>Abonnement</h2>
            {kv([
              ['Formule', PLAN[a.plan]],
              ['Statut', STATUS_LABEL[a.status]],
              ['Échéance', a.endsAt ? `${date(a.endsAt, { day: 'numeric', month: 'long', year: 'numeric' })}${a.daysLeft !== null ? ` · ${a.daysLeft >= 0 ? `dans ${a.daysLeft} j` : `il y a ${-a.daysLeft} j`}` : ''}` : '—'],
            ])}
            <h3>Historique de l&apos;abonnement</h3>
            {a.events.map((e) => (
              <div key={e.id} className="sumrow" style={{ borderTop: '1px solid var(--border)' }}>
                <span>{{ trial_started: 'Essai démarré', paid: 'Paiement confirmé', days_offered: 'Jours offerts' }[e.kind] ?? e.kind}{e.days ? ` · +${e.days} j` : ''}{e.reason ? ` · « ${e.reason === 'referral' ? 'parrainage' : e.reason} »` : ''}</span>
                <span className="muted num">{date(e.createdAt)}</span>
              </div>
            ))}
          </section>
          <section className="card card-b">
            <h2 style={{ marginTop: 0 }}>Parrainage</h2>
            {kv([
              ['Lien', a.referral.code ? `…/signup?ref=${a.referral.code}` : '—'],
              ['Filleules inscrites', String(a.referral.signed)],
              ['Filleules abonnées', String(a.referral.paid)],
              ['Jours gagnés', `${a.referral.days} sur 365 par an`],
            ])}
          </section>
        </div>
      )}

      {tab === 'payments' && (
        <section className="card" style={{ overflowX: 'auto' }}>
          {a.payments.length ? (
            <table className="tbl num">
              <thead><tr><th>Date</th><th>Formule</th><th className="r">Montant</th><th>Moyen</th><th>Référence KPay</th><th>Statut</th><th>Facture</th></tr></thead>
              <tbody>
                {a.payments.map((x) => (
                  <tr key={x.id}>
                    <td>{dateTime(x.at)}</td>
                    <td>{PLAN[x.plan]} · {x.months} mois</td>
                    <td className="r">{fcfa(x.amount, x.currency)}</td>
                    <td>{{ orange: 'Orange Money', mtn: 'MTN MoMo', card: 'Carte' }[x.method]}</td>
                    <td>{x.ref ?? '—'}</td>
                    <td><span className={`st ${PAY_STATUS[x.status]?.[1] ?? ''}`}>{PAY_STATUS[x.status]?.[0] ?? x.status}</span></td>
                    <td>{x.invoice ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="muted card-b">Aucun paiement.</p>
          )}
        </section>
      )}

      {tab === 'history' && (
        <section className="card">
          <div className="card-h"><h2>Historique de l&apos;administration</h2></div>
          {a.history.length ? (
            a.history.map((h) => (
              <div key={h.id} className="row" style={{ display: 'block' }}>
                <b>{h.kind}</b> · {h.actorName}
                <div className="muted num" style={{ fontSize: 12 }}>{dateTime(h.createdAt)} · {JSON.stringify(h.data)}</div>
              </div>
            ))
          ) : (
            <p className="muted card-b">Aucune action de l&apos;administration sur ce compte.</p>
          )}
        </section>
      )}
    </>
  );
}
