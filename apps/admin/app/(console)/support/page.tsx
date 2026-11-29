import { schema } from '@koeda/db';
import { asc, count, desc, eq } from 'drizzle-orm';
import Link from 'next/link';
import { AutoRefresh, ReplyBox } from '@/components/support-actions';
import { listAgencies, STATUS_LABEL } from '@/lib/data';
import { getDb } from '@/lib/db';
import { dateTime, PLAN } from '@/lib/format';
import { requireAdmin } from '@/lib/guard';

const TABS = { open: 'Ouvertes', waiting: 'En attente', resolved: 'Résolues' } as const;
type Tab = keyof typeof TABS;

/** C-16 : toutes les conversations, avec l'agence, son abonnement et son activité récente. */
export default async function Support({ searchParams }: { searchParams: Promise<{ tab?: string; c?: string }> }) {
  const sp = await searchParams;
  await requireAdmin();
  const tab: Tab = sp.tab && sp.tab in TABS ? (sp.tab as Tab) : 'open';
  const { db } = getDb();
  const c_ = schema.supportConversations;
  const fields = { id: c_.id, subject: c_.subject, status: c_.status, at: c_.lastMessageAt, agencyId: c_.agencyId, agency: schema.agencies.name };
  const counts = Object.fromEntries((await db.select({ status: c_.status, n: count() }).from(c_).groupBy(c_.status)).map((x) => [x.status, x.n]));
  const list = await db.select(fields).from(c_).innerJoin(schema.agencies, eq(schema.agencies.id, c_.agencyId)).where(eq(c_.status, tab)).orderBy(desc(c_.lastMessageAt)).limit(100);
  const picked = sp.c && /^[0-9a-f-]{36}$/i.test(sp.c) ? sp.c : null;
  const current = (picked ? (await db.select(fields).from(c_).innerJoin(schema.agencies, eq(schema.agencies.id, c_.agencyId)).where(eq(c_.id, picked)))[0] : null) ?? list[0];
  const m = schema.supportMessages;
  const messages = current ? await db.select().from(m).where(eq(m.conversationId, current.id)).orderBy(asc(m.createdAt)) : [];
  const agency = current ? (await listAgencies()).find((a) => a.id === current.agencyId) : null;
  const replies = await db.select().from(schema.savedReplies).orderBy(asc(schema.savedReplies.title));
  return (
    <>
      <AutoRefresh seconds={20} />
      <div className="pgh">
        <div>
          <div className="crumb">Plateforme</div>
          <h1>Support</h1>
          <p className="sub">{counts.open ?? 0} conversations ouvertes</p>
        </div>
        <Link className="btn btn-secondary btn-sm" href="/support/faq">FAQ et réponses enregistrées</Link>
      </div>
      <div className="tabs2">
        {(Object.keys(TABS) as Tab[]).map((k) => (
          <Link key={k} href={`/support?tab=${k}`} aria-current={tab === k ? 'page' : undefined}>{TABS[k]} <span className="cnt">{counts[k] ?? 0}</span></Link>
        ))}
      </div>
      {!current ? (
        <div className="card card-b" style={{ textAlign: 'center' }}><b>Aucune conversation ici.</b></div>
      ) : (
        <div className="support-grid">
          <section className="card">
            {list.map((x) => (
              <Link key={x.id} className="row" href={`/support?tab=${tab}&c=${x.id}`} aria-current={x.id === current.id ? 'page' : undefined} style={{ display: 'block', background: x.id === current.id ? 'var(--accent-soft)' : undefined }}>
                <b>{x.agency}</b> <span className="muted num" style={{ fontSize: 12 }}>{dateTime(x.at)}</span>
                <div className="muted" style={{ fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{x.subject}</div>
              </Link>
            ))}
          </section>
          <section className="card" style={{ display: 'flex', flexDirection: 'column' }}>
            <div className="card-h"><h2>{current.subject}</h2><span className="muted" style={{ fontSize: 13 }}>{current.agency}</span></div>
            <div className="card-b chat" style={{ maxHeight: 460, overflowY: 'auto' }}>
              {messages.map((msg) => (
                <div key={msg.id} className={`msg ${msg.author === 'koeda' ? 'me' : 'them'}`}>
                  <span style={{ whiteSpace: 'pre-wrap' }}>{msg.body}</span>
                  <span className="t">{msg.authorName} · {dateTime(msg.createdAt)}</span>
                </div>
              ))}
            </div>
            <ReplyBox conversationId={current.id} agency={current.agency} status={current.status} replies={replies.map((r) => ({ title: r.title, body: r.body }))} />
          </section>
          {agency && (
            <section className="card card-b">
              <b>{agency.name}</b>
              <p className="muted" style={{ fontSize: 13, margin: '2px 0 10px' }}>{agency.city} · {agency.country}</p>
              <div className="sumrow"><span className="muted">Formule</span><b>{PLAN[agency.plan]}</b></div>
              <div className="sumrow"><span className="muted">Statut</span><b>{STATUS_LABEL[agency.status]}</b></div>
              <div className="sumrow"><span className="muted">Commandes 7 j</span><b className="num">{agency.orders7}</b></div>
              <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                <Link className="btn btn-secondary btn-sm" href={`/agencies/${agency.id}`}>Ouvrir la fiche</Link>
                {agency.phone && <a className="btn btn-secondary btn-sm" href={`https://wa.me/${agency.phone.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
              </div>
            </section>
          )}
        </div>
      )}
    </>
  );
}
