import { ArrowLeft01Icon, Briefcase01Icon, WhatsappIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { schema } from '@koeda/db';
import { and, asc, count, desc, eq, gte, sql } from 'drizzle-orm';
import Link from 'next/link';
import { AutoRefresh, ReplyBox, ResolveButton } from '@/components/support-actions';
import { listAgencies, type AgencyRow } from '@/lib/data';
import { getDb } from '@/lib/db';
import { PLAN } from '@/lib/format';
import { requireAdmin } from '@/lib/guard';

const TABS = { open: 'Ouvertes', waiting: 'En attente', resolved: 'Résolues' } as const;
type Tab = keyof typeof TABS;
const PLANTAG = { essentiel: '', pro: 'pro', business: 'biz' } as const;
const ST = { trial: ['cours', 'Essai'], active: ['liv', 'Actif'], grace: ['aff', 'Grâce'], blocked: ['ech', 'Bloqué'], suspended: ['ann', 'Suspendu'] } as const;
const hm = (d: Date) => new Intl.DateTimeFormat('fr', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Douala' }).format(d).replace(':', ' h ');
const when = (d: Date) => (Date.now() - +d < 86_400_000 && new Date().getDate() === d.getDate() ? hm(d) : Date.now() - +d < 2 * 86_400_000 ? 'hier' : new Intl.DateTimeFormat('fr', { day: 'numeric', month: 'short' }).format(d));
const country = (c: string) => new Intl.DisplayNames(['fr'], { type: 'region' }).of(c) ?? c;
const mins = (n: number) => (n < 60 ? `${n} min` : `${Math.round(n / 60)} h`);
const ago = (d: Date | null | undefined) => {
  if (!d) return '—';
  const n = Math.round((Date.now() - +new Date(d)) / 60_000);
  return n < 60 ? `il y a ${Math.max(1, n)} min` : n < 1440 ? `il y a ${Math.round(n / 60)} h` : `il y a ${Math.round(n / 1440)} j`;
};
const browserOf = (ua: string | null | undefined) => (!ua ? '—' : /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Autre');

/** Temps moyen de première réponse de l'équipe sur 30 jours (minutes), ou null sans donnée. */
async function meanReply() {
  const m = schema.supportMessages;
  const rows = await getDb()
    .db.select({ first: sql<Date | null>`min(${m.createdAt}) filter (where ${m.author} = 'agency')`, reply: sql<Date | null>`min(${m.createdAt}) filter (where ${m.author} = 'koeda')` })
    .from(m)
    .where(gte(m.createdAt, new Date(Date.now() - 30 * 86_400_000)))
    .groupBy(m.conversationId);
  const d = rows.filter((x) => x.first && x.reply && +new Date(x.reply) > +new Date(x.first)).map((x) => (+new Date(x.reply!) - +new Date(x.first!)) / 60_000);
  return d.length ? Math.round(d.reduce((s, x) => s + x, 0) / d.length) : null;
}

/** C-16 : boîte de réception (liste, conversation, contexte de l'agence) ; sur mobile, liste puis conversation. */
export default async function Support({ searchParams }: { searchParams: Promise<{ tab?: string; c?: string }> }) {
  const sp = await searchParams;
  await requireAdmin();
  const tab: Tab = sp.tab && sp.tab in TABS ? (sp.tab as Tab) : 'open';
  const { db } = getDb();
  const c_ = schema.supportConversations;
  const fields = { id: c_.id, subject: c_.subject, status: c_.status, at: c_.lastMessageAt, agencyId: c_.agencyId, agency: schema.agencies.name, partner: schema.partners.displayName, driver: schema.drivers.name };
  // Auteur : équipe de l'agence, ou l'un de ses partenaires ou livreurs (décision du 29/11).
  const from = () => db.select(fields).from(c_).innerJoin(schema.agencies, eq(schema.agencies.id, c_.agencyId)).leftJoin(schema.partners, eq(schema.partners.id, c_.partnerId)).leftJoin(schema.drivers, eq(schema.drivers.id, c_.driverId));
  const who = (x: { partner: string | null; driver: string | null }) => (x.partner ? `Partenaire ${x.partner}` : x.driver ? `Livreur ${x.driver}` : null);
  const counts = Object.fromEntries((await db.select({ status: c_.status, n: count() }).from(c_).groupBy(c_.status)).map((x) => [x.status, x.n]));
  const list = await from().where(eq(c_.status, tab)).orderBy(desc(c_.lastMessageAt)).limit(100);
  const picked = sp.c && /^[0-9a-f-]{36}$/i.test(sp.c) ? sp.c : null;
  const current = (picked ? (await from().where(eq(c_.id, picked)))[0] : null) ?? list[0];
  const m = schema.supportMessages;
  const messages = current ? await db.select().from(m).where(eq(m.conversationId, current.id)).orderBy(asc(m.createdAt)) : [];
  const agencies = await listAgencies();
  const ag = (id: string): AgencyRow | undefined => agencies.find((a) => a.id === id);
  const agency = current ? ag(current.agencyId) : undefined;
  const author = messages.find((x) => x.author === 'agency')?.authorName;
  const ss = schema.session;
  const [last] = agency
    ? await db.select({ at: sql<Date | null>`max(${ss.updatedAt})`, ua: sql<string | null>`(array_agg(${ss.userAgent} order by ${ss.updatedAt} desc))[1]` }).from(ss).innerJoin(schema.members, eq(schema.members.userId, ss.userId)).where(and(eq(schema.members.agencyId, agency.id), eq(schema.members.isOwner, true)))
    : [];
  const replies = await db.select().from(schema.savedReplies).orderBy(asc(schema.savedReplies.title));
  const mean = await meanReply();
  const openN = counts.open ?? 0;
  return (
    <>
      <AutoRefresh seconds={20} />
      <div className="pgh">
        <div>
          <div className="crumb">Plateforme</div>
          <h1>Support</h1>
          <div className="sub">{openN} conversation{openN > 1 ? 's' : ''} ouverte{openN > 1 ? 's' : ''}{mean !== null ? ` · réponse moyenne : ${mins(Math.max(1, mean))}` : ''}</div>
        </div>
        <div className="acts"><Link className="btn btn-secondary btn-sm" href="/support/faq">FAQ et réponses enregistrées</Link></div>
      </div>
      <div className="inbox">
        <div className="ib-list" style={picked ? undefined : { display: 'block' }}>
          <div className="ib-tabs">
            {(Object.keys(TABS) as Tab[]).map((k) => (
              <Link key={k} href={`/support?tab=${k}`} className={tab === k ? 'on' : undefined} aria-current={tab === k ? 'page' : undefined}>{TABS[k]}{k !== 'resolved' && counts[k] ? ` ${counts[k]}` : ''}</Link>
            ))}
          </div>
          {list.map((x) => {
            const a = ag(x.agencyId);
            return (
              <Link key={x.id} href={`/support?tab=${tab}&c=${x.id}`} className={`ib-it${x.id === current?.id ? ' on' : ''}`} aria-current={x.id === current?.id ? 'page' : undefined}>
                <div className="ib-t"><b>{x.agency}</b><span className="muted">{when(x.at)}</span></div>
                <div className="muted">{who(x) ? `${who(x)} · ` : ''}{x.subject}</div>
                {a && <div><span className={`plantag ${PLANTAG[a.plan]}`}>{PLAN[a.plan]}</span> {x.status === 'open' && <span className="dotn" aria-label="À traiter" />}</div>}
              </Link>
            );
          })}
          {!list.length && <div className="banner info" style={{ margin: 12 }}>{tab === 'open' ? 'Aucune conversation ouverte. Bon travail.' : 'Aucune conversation ici.'}</div>}
        </div>
        {current ? (
          <div className="ib-conv">
            <div className="ib-h">
              <Link className="ibtn ib-back" href={`/support?tab=${tab}`} aria-label="Retour à la liste"><HugeiconsIcon icon={ArrowLeft01Icon} className="ico" /></Link>
              <div className="grow"><b>{current.subject}</b><div className="muted" style={{ fontSize: 12 }}>{[author, who(current), current.agency].filter(Boolean).join(' · ')}</div></div>
              <ResolveButton conversationId={current.id} status={current.status} />
            </div>
            <div className="chat ib-msgs" style={{ maxHeight: 480, overflowY: 'auto' }}>
              {messages.map((msg) => (
                <div key={msg.id} className={`msg ${msg.author === 'koeda' ? 'me' : 'them'}`}>
                  <span style={{ whiteSpace: 'pre-wrap' }}>{msg.body}</span>
                  <span className="t">{msg.authorName.split(' ')[0]} · {hm(msg.createdAt)}</span>
                </div>
              ))}
            </div>
            <ReplyBox conversationId={current.id} agency={current.agency} replies={replies.map((r) => ({ title: r.title, body: r.body }))} />
          </div>
        ) : (
          <div className="ib-conv" style={{ display: 'grid', placeItems: 'center' }}><p className="muted">Choisissez une conversation.</p></div>
        )}
        <div className="ib-ctx">
          {agency && (
            <>
              <b>{agency.name}</b>
              <div className="muted" style={{ fontSize: 12, marginBottom: 10 }}>{agency.city} · {country(agency.country)}</div>
              <table className="tbl kvt">
                <tbody>
                  <tr><td>Formule</td><td><span className={`plantag ${PLANTAG[agency.plan]}`}>{PLAN[agency.plan]}</span></td></tr>
                  <tr><td>Statut</td><td><span className={`st ${ST[agency.status][0]}`}>{ST[agency.status][1]}</span></td></tr>
                  <tr><td>Commandes 7 j</td><td className="num">{agency.orders7}</td></tr>
                  <tr><td>Connexion</td><td>{ago(last?.at)}</td></tr>
                  <tr><td>Navigateur</td><td>{browserOf(last?.ua)}</td></tr>
                </tbody>
              </table>
              <div style={{ display: 'grid', gap: 6, marginTop: 12 }}>
                <Link className="btn btn-secondary btn-sm" href={`/agencies/${agency.id}`}><HugeiconsIcon icon={Briefcase01Icon} className="ico" />Ouvrir la fiche</Link>
                {agency.phone && <a className="btn btn-secondary btn-sm" href={`https://wa.me/${agency.phone.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer"><HugeiconsIcon icon={WhatsappIcon} className="ico" />WhatsApp</a>}
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
