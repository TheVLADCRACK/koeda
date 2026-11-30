import { Add01Icon, BubbleChatIcon, Delete02Icon, Download01Icon, HourglassIcon, MoreHorizontalIcon, PauseIcon, SquareLock02Icon, Tick02Icon, ViewIcon, WhatsappIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { PLAN_LIMITS } from '@koeda/core';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AddNote, OfferDays, Suspension, WriteToAgency } from '@/components/agency-actions';
import { CsvExport } from '@/components/csv-export';
import { InvoicePdf } from '@/components/invoice-pdf';
import { loadAgency, type AgencyDetail } from '@/lib/data';
import { env } from '@/lib/env';
import { change, date, dateTime, fcfa, monogram, PAY_STATUS, PLAN } from '@/lib/format';
import { requireAdmin } from '@/lib/guard';

const TABS = { info: 'Informations', activity: 'Activité', subscription: 'Abonnement', payments: 'Paiements', support: 'Support', history: 'Historique' } as const;
type Tab = keyof typeof TABS;
const ST = { trial: 'cours', active: 'liv', grace: 'aff', blocked: 'ech', suspended: 'ann' } as const;
const PAYST: Record<string, string> = { ok: 'liv', warn: 'aff', err: 'ech' };
const PLANTAG = { essentiel: '', pro: 'pro', business: 'biz' } as const;
const METHOD: Record<string, string> = { orange: 'Orange Money', mtn: 'MTN MoMo', card: 'Carte', checkout: 'Page de paiement' };
const PROVIDER: Record<string, string> = { kpay: 'KPay', saspay: 'SasPay' };
const mask = (p: string | null) => (p ? `${p.slice(0, 4)} ${p.slice(4, 5)} ${p.slice(5, 7)} •• •• ${p.slice(-2)}` : '—');
const country = (c: string) => new Intl.DisplayNames(['fr'], { type: 'region' }).of(c) ?? c;
const long = (iso: string) => date(iso, { day: 'numeric', month: 'long', year: 'numeric' });
const short = (iso: string) => date(iso, { day: 'numeric', month: 'short' });
const AUDIT: Record<string, string> = { 'agency.days_offered': 'Jours offerts', 'agency.suspended': 'Agence suspendue', 'agency.reactivated': 'Agence réactivée', 'support.started': 'Conversation ouverte', export: 'Export' };

/** Les 30 derniers jours (dates locales de l'agence), du plus ancien à aujourd'hui. */
function last30(timeZone: string) {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone });
  return Array.from({ length: 30 }, (_, i) => f.format(new Date(Date.now() - (29 - i) * 86_400_000)));
}

function Kvt({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <table className="tbl kvt">
      <tbody>
        {rows.map(([k, v]) => (
          <tr key={k}><td>{k}</td><td>{v}</td></tr>
        ))}
      </tbody>
    </table>
  );
}

function SupportCard({ a }: { a: AgencyDetail }) {
  return (
    <div className="card">
      <div className="card-h"><h3>Support</h3><WriteToAgency agencyId={a.id} name={a.name} /></div>
      <div className="feed2">
        {a.support.map((c) => (
          <div key={c.id}>
            <span className="fi" style={c.status === 'resolved' ? { background: 'var(--success-soft)', color: 'var(--success-text)' } : undefined}><HugeiconsIcon icon={c.status === 'resolved' ? Tick02Icon : BubbleChatIcon} className="ico" style={{ width: 15, height: 15 }} /></span>
            <div className="grow">
              <Link href={`/support?c=${c.id}`}><b>{c.subject}</b></Link>
              <div className="muted">{[c.partner && `Partenaire ${c.partner}`, c.driver && `Livreur ${c.driver}`, { open: 'Ouverte', waiting: 'En attente', resolved: 'Résolue' }[c.status], short(c.at)].filter(Boolean).join(' · ')}</div>
            </div>
          </div>
        ))}
        {!a.support.length && <p className="muted" style={{ padding: '12px 16px', margin: 0, fontSize: 13 }}>Aucune conversation.</p>}
      </div>
    </div>
  );
}

function HistoryCard({ a }: { a: AgencyDetail }) {
  const icon = (k: string): IconSvgElement => (k === 'agency.days_offered' ? Add01Icon : k.startsWith('agency.') ? PauseIcon : k === 'support.started' ? BubbleChatIcon : HourglassIcon);
  return (
    <div className="card">
      <div className="card-h"><h3>Historique de l&apos;administration</h3></div>
      <div className="feed2">
        {a.history.map((h) => {
          const d = h.data as { days?: number; reason?: string; why?: string };
          return (
            <div key={h.id}>
              <span className="fi"><HugeiconsIcon icon={icon(h.kind)} className="ico" style={{ width: 15, height: 15 }} /></span>
              <div className="grow">
                <b>{h.kind === 'agency.days_offered' && d.days ? `${d.days} jours offerts` : (AUDIT[h.kind] ?? h.kind)}</b> par {h.actorName}{(d.reason ?? d.why) ? ` · « ${d.reason ?? d.why} »` : ''}
                <div className="muted num">{dateTime(h.createdAt)}</div>
              </div>
            </div>
          );
        })}
        {!a.history.length && <p className="muted" style={{ padding: '12px 16px', margin: 0, fontSize: 13 }}>Aucune action de l&apos;administration sur ce compte.</p>}
      </div>
    </div>
  );
}

/** Fiche agence (C-06 à C-10) : chiffres agrégés uniquement, jamais le détail des commandes ni des clients finaux. */
export default async function AgencyPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const [{ id }, { tab: t }] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const admin = await requireAdmin();
  const a = await loadAgency(id);
  if (!a) notFound();
  const tab: Tab = t && t in TABS ? (t as Tab) : 'info';
  const isSuper = admin.role === 'super_admin';
  const limits = PLAN_LIMITS[a.plan];
  const per = a.activity.perDay;
  const max = Math.max(1, ...per.map((x) => x.n));
  const avg = per.length ? Math.round(per.reduce((s, x) => s + x.n, 0) / 30) : 0;
  const today = last30(a.timezone)[29]!;
  const lastPaid = a.payments.find((x) => x.status === 'succeeded');
  const offered = a.events.find((e) => e.kind === 'days_offered');
  const st = a.status === 'suspended' ? 'Suspendu' : a.status === 'trial' ? `Essai jusqu'au ${a.endsAt ? short(a.endsAt) : '—'}` : a.status === 'active' ? `Actif jusqu'au ${a.endsAt ? date(a.endsAt, { day: 'numeric', month: 'long' }) : '—'}` : a.status === 'grace' ? 'Grâce' : 'Bloqué';
  const c7 = change(a.activity.launched7, a.activity.launchedPrev7);
  return (
    <>
      <div className="aghd">
        <span className="ag-logo" style={{ width: 48, height: 48, fontSize: 13, borderRadius: 12 }} aria-hidden="true">{monogram(a.name)}</span>
        <div className="grow">
          <div className="crumb"><Link className="link" href="/agencies">Agences</Link> / {a.name}</div>
          <h1>{a.name}</h1>
          <div className="sub">{a.city} · {country(a.country)} · {a.currency === 'XAF' || a.currency === 'XOF' ? 'FCFA' : a.currency} · inscrite le {long(a.createdAt)} <span className={`plantag ${PLANTAG[a.plan]}`}>{PLAN[a.plan]}</span> <span className={`st ${ST[a.status]}`}>{st}</span></div>
        </div>
        <div className="acts">
          {a.owner.whatsapp && <a className="btn btn-secondary btn-sm" href={`https://wa.me/${a.owner.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(`Bonjour ${a.owner.name?.split(' ')[0] ?? ''}, ici l'équipe Koeda.`)}`} target="_blank" rel="noopener noreferrer"><HugeiconsIcon icon={WhatsappIcon} className="ico" />WhatsApp</a>}
          {isSuper && <OfferDays agencies={[{ id: a.id, name: a.name, endsAt: a.endsAt }]} />}
          <Link className="ibtn" href={`/agencies/${a.id}?tab=info#actions`} aria-label="Actions"><HugeiconsIcon icon={MoreHorizontalIcon} className="ico" /></Link>
        </div>
      </div>
      {a.suspension && (
        <div className="banner err" role="status" style={{ marginBottom: 14 }}>
          <HugeiconsIcon icon={PauseIcon} className="ico ic-in" /> Suspendue le {short(a.suspension.at)}{a.history.find((h) => h.kind === 'agency.suspended') ? ` par ${a.history.find((h) => h.kind === 'agency.suspended')!.actorName}` : ''} : {a.suspension.reason}.{' '}
          {isSuper && <Suspension agencyId={a.id} name={a.name} suspended inline />}
        </div>
      )}
      <div className="tabs2">
        {(Object.keys(TABS) as Tab[]).map((k) => (
          <Link key={k} href={`/agencies/${a.id}?tab=${k}`} aria-current={tab === k ? 'page' : undefined}>{TABS[k]}</Link>
        ))}
      </div>

      {tab === 'info' && (
        <div className="lgrid">
          <div>
            <div className="card">
              <div className="card-h"><h3>Identité</h3></div>
              <Kvt
                rows={[
                  ['Propriétaire', a.owner.name ?? '—'],
                  ['E-mail', a.owner.email ?? '—'],
                  ['Téléphone', <span className="num" key="p">{mask(a.owner.phone)}</span>],
                  ['WhatsApp', <span className="num" key="w">{mask(a.owner.whatsapp)}{a.owner.marketing ? ' · accepte les annonces' : ''}</span>],
                  ['Pays, devise, fuseau', `${country(a.country)} · ${a.currency} · ${a.timezone}`],
                  ['Langue', a.owner.locale === 'en' ? 'Anglais' : 'Français'],
                  ['Inscription', `${long(a.createdAt)}${a.source ? ` · source : lien de parrainage (${a.source})` : ''}`],
                ]}
              />
            </div>
            <div style={{ height: 16 }} />
            <div className="card">
              <div className="card-h"><h3>Réponses d&apos;onboarding</h3></div>
              {a.answers.length ? <Kvt rows={a.answers.map((x) => [x.question, x.answer])} /> : <p className="muted" style={{ padding: '12px 16px', margin: 0 }}>Pas encore de réponses.</p>}
            </div>
          </div>
          <div>
            <div className="card">
              <div className="card-h"><h3>Notes internes</h3><span className="cap" style={{ margin: 0 }}>invisibles de l&apos;agence</span></div>
              <div style={{ padding: '14px 16px' }}>
                <div className="notes">
                  {a.notes.map((n) => (
                    <div key={n.id} className="nt"><b>{n.authorName}</b> · {short(n.createdAt)}<p style={{ whiteSpace: 'pre-wrap' }}>{n.text}</p></div>
                  ))}
                  <AddNote agencyId={a.id} />
                </div>
              </div>
            </div>
            <div style={{ height: 16 }} />
            <div className="card" id="actions">
              <div className="card-h"><h3>Actions</h3></div>
              {!isSuper && <div className="banner info" style={{ margin: '12px 16px 0' }}>Les actions (suspendre, exporter, supprimer) sont réservées aux super admins.</div>}
              <div className="actlist">
                <div>
                  <HugeiconsIcon icon={Download01Icon} className="ico" />
                  <div className="grow"><b>Exporter ses données</b><div className="muted">Identité, abonnement et paiements · journalisé</div></div>
                  {isSuper && <CsvExport what="agencies" file={`koeda-${monogram(a.name).toLowerCase()}`} rows={[{ Agence: a.name, Ville: a.city, Pays: a.country, Propriétaire: a.owner.name, 'E-mail': a.owner.email, Formule: PLAN[a.plan], Échéance: a.endsAt?.slice(0, 10), Inscription: a.createdAt.slice(0, 10) }, ...a.payments.map((x) => ({ Agence: a.name, Ville: '', Pays: '', Propriétaire: '', 'E-mail': '', Formule: `${PLAN[x.plan]} ${x.months} mois`, Échéance: `${x.amount} ${x.currency} · ${x.status} · ${x.ref ?? ''}`, Inscription: x.at.slice(0, 10) }))]} />}
                </div>
                <div>
                  <HugeiconsIcon icon={ViewIcon} className="ico" />
                  <div className="grow"><b>Accès du support</b><div className="muted">Non autorisé par l&apos;agence</div></div>
                  <span className="st ann">Fermé</span>
                </div>
                {isSuper && (
                  <div>
                    <HugeiconsIcon icon={PauseIcon} className="ico" />
                    <div className="grow"><b>{a.suspension ? "Réactiver l'agence" : "Suspendre l'agence"}</b><div className="muted">{a.suspension ? "Rend aussitôt l'accès à l'agence" : 'Motif obligatoire'}</div></div>
                    <Suspension agencyId={a.id} name={a.name} suspended={!!a.suspension} />
                  </div>
                )}
                {isSuper && (
                  <div>
                    <HugeiconsIcon icon={Delete02Icon} className="ico" />
                    <div className="grow"><b>Suppression définitive</b><div className="muted">Sur demande de l&apos;agence · super admin</div></div>
                    <Link className="btn btn-alert btn-sm" href={`/deletions?agency=${a.id}`}>Demander</Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'activity' && (
        <>
          <div className="kpis">
            <div className="kpi2"><div className="t">Commandes lancées · 7 j</div><div className={`v num${a.activity.launched7 ? '' : ' muted'}`}>{a.activity.launched7 || '—'}</div><div className={`d ${c7?.startsWith('▲') ? 'up' : 'muted'} num`}>{a.activity.launched7 ? `${c7 ?? '—'} vs 7 j avant` : 'Pas encore de commande lancée'}</div></div>
            <div className="kpi2"><div className="t">Livrées · 7 j</div><div className="v num">{a.activity.delivered7}</div><div className="d muted num">{a.activity.launched7 ? `${Math.round((a.activity.delivered7 / a.activity.launched7) * 100)} % des lancées` : '—'}</div></div>
            <div className="kpi2"><div className="t">Commandes lancées · 30 j</div><div className="v num">{new Intl.NumberFormat('fr').format(a.activity.launched30)}</div><div className="d muted num">moyenne {avg} / jour</div></div>
            <div className="kpi2"><div className="t">Livreurs actifs</div><div className="v num">{a.activity.drivers}{limits.drivers ? ` / ${limits.drivers}` : ''}</div><div className="d muted num">{limits.drivers ? `limite de la formule ${PLAN[a.plan]}` : 'sans limite'}</div></div>
          </div>
          <div className="lgrid" style={{ marginTop: 16 }}>
            <div className="card">
              <div className="card-h"><h3>Commandes lancées par jour</h3><span className="cap" style={{ margin: 0 }}>30 jours</span></div>
              <div style={{ padding: '14px 16px 12px' }}>
                <svg viewBox="0 0 600 140" style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label="Commandes lancées par jour sur 30 jours">
                  <line x1="0" y1="130" x2="600" y2="130" stroke="var(--border)" />
                  {last30(a.timezone).map((d, i) => {
                    const n = per.find((x) => x.d === d)?.n ?? 0;
                    const h = (n / max) * 120;
                    return <rect key={d} x={i * 20 + 3} y={130 - h} width="14" height={Math.max(h, 0)} rx="4" fill={d === today ? 'var(--accent)' : 'var(--accent-soft)'}><title>{`${d} : ${n}`}</title></rect>;
                  })}
                </svg>
                <div className="legend">
                  <span><i style={{ background: 'var(--accent-soft)', height: 8, width: 8 }} />30 derniers jours</span>
                  <span><i style={{ background: 'var(--accent)', height: 8, width: 8 }} />aujourd&apos;hui · {per.find((x) => x.d === today)?.n ?? 0}</span>
                  <span style={{ marginLeft: 'auto' }}>moyenne {avg} / jour</span>
                </div>
              </div>
            </div>
            <div className="card">
              <div className="card-h"><h3>Équipe et usage</h3></div>
              <Kvt
                rows={[
                  ['Utilisateurs du back-office', `${a.activity.users}${limits.users ? ` / ${limits.users}` : ''}`],
                  ['Partenaires', `${a.activity.partners} · dont ${a.activity.connectedPartners} connectés à l'espace partenaire`],
                  ['Dernière connexion du propriétaire', a.owner.lastLogin ? dateTime(a.owner.lastLogin) : '—'],
                  ['Premier relevé envoyé', a.firstStatement ? date(a.firstStatement, { day: 'numeric', month: 'long' }) : '—'],
                ]}
              />
            </div>
          </div>
          <div className="banner info" style={{ marginTop: 16 }}><HugeiconsIcon icon={SquareLock02Icon} className="ico ic-in" /> Chiffres agrégés uniquement. Le détail des commandes, des clients finaux et des partenaires reste privé.</div>
        </>
      )}

      {tab === 'subscription' && (
        <div className="lgrid">
          <div className="card">
            <div className="card-h"><h3>Abonnement</h3></div>
            <Kvt
              rows={[
                ['Formule', <><span className={`plantag ${PLANTAG[a.plan]}`}>{PLAN[a.plan]}</span>{lastPaid ? ` ${lastPaid.months >= 12 ? 'annuel' : 'mensuel'}` : ''}</>],
                ['Statut', <span key="s" className={`st ${ST[a.status]}`}>{st.split(' ')[0]}</span>],
                ['Échéance', a.endsAt ? `${long(a.endsAt)}${a.daysLeft !== null ? ` · ${a.daysLeft >= 0 ? `dans ${a.daysLeft} jours` : `il y a ${-a.daysLeft} jours`}` : ''}` : '—'],
                ['Jours offerts', offered?.days ? `+${offered.days} (${offered.reason === 'referral' ? 'parrainage' : (offered.reason ?? '—')}, ${short(offered.createdAt)})` : '—'],
                ['Prix appliqué', lastPaid ? `${fcfa(Math.round(lastPaid.amount / lastPaid.months), lastPaid.currency)} / mois (prix du ${short(lastPaid.at)})` : '—'],
              ]}
            />
          </div>
          <div className="card">
            <div className="card-h"><h3>Parrainage</h3></div>
            <Kvt
              rows={[
                ['Lien', a.referral.code ? `koeda…/inscription?ref=${a.referral.code}` : '—'],
                ['Filleuls inscrits', String(a.referral.signed)],
                ['Filleuls abonnés', String(a.referral.paid)],
                ['Jours gagnés', `${a.referral.days} sur 365 par an`],
              ]}
            />
          </div>
        </div>
      )}

      {tab === 'payments' && (
        <>
          <div className="card">
            <div className="card-h">
              <h3>Paiements</h3>
              <CsvExport what="payments" file={`koeda-paiements-${monogram(a.name).toLowerCase()}`} rows={a.payments.map((x) => ({ Date: x.at.slice(0, 10), Formule: `${PLAN[x.plan]} ${x.months} mois`, Montant: x.amount, Devise: x.currency, Moyen: METHOD[x.method] ?? x.method, Prestataire: PROVIDER[x.provider] ?? x.provider, Référence: x.ref, Statut: PAY_STATUS[x.status]?.[0] ?? x.status, Facture: x.invoice }))} />
            </div>
            {a.payments.length ? (
              <table className="tbl num">
                <thead><tr><th>Date</th><th className="hm">Formule</th><th className="r">Montant</th><th className="hm">Moyen</th><th className="hm">Référence</th><th>Statut</th><th className="r">Facture</th></tr></thead>
                <tbody>
                  {a.payments.map((x) => (
                    <tr key={x.id}>
                      <td>{long(x.at)}</td>
                      <td className="hm">{PLAN[x.plan]} · {x.months} mois</td>
                      <td className="r">{fcfa(x.amount, x.currency)}</td>
                      <td className="hm">{METHOD[x.method] ?? x.method}</td>
                      <td className="hm">{x.ref ?? '—'}<span className="muted"> · {PROVIDER[x.provider] ?? x.provider}</span></td>
                      <td><span className={`st ${PAYST[PAY_STATUS[x.status]?.[1] ?? ''] ?? ''}`}>{PAY_STATUS[x.status]?.[0] ?? x.status}</span></td>
                      <td className="r">{x.invoice && x.snapshot ? <InvoicePdf number={x.invoice} snapshot={x.snapshot as Parameters<typeof InvoicePdf>[0]['snapshot']} siteUrl={env().PUBLIC_SITE_URL ?? null} /> : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="muted" style={{ padding: '12px 16px', margin: 0 }}>Aucun paiement.</p>
            )}
          </div>
          <div className="lgrid" style={{ marginTop: 16 }}>
            <SupportCard a={a} />
            <HistoryCard a={a} />
          </div>
        </>
      )}

      {tab === 'support' && <SupportCard a={a} />}
      {tab === 'history' && <HistoryCard a={a} />}
    </>
  );
}
