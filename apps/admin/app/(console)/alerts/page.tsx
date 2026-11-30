import { Add01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { schema } from '@koeda/db';
import { count, desc } from 'drizzle-orm';
import Link from 'next/link';
import { AnnouncementMenu } from '@/components/announcement-menu';
import { getDb } from '@/lib/db';
import { date, PLAN } from '@/lib/format';
import { requireAdmin } from '@/lib/guard';

type Row = typeof schema.announcements.$inferSelect;
const TABS = { live: 'En cours', scheduled: 'Programmés', draft: 'Brouillons', done: 'Terminés' } as const;
type Tab = keyof typeof TABS;
const STATUS: Record<string, string> = { trial: 'Essai', active: 'Actif', grace: 'Grâce', blocked: 'Bloqué', suspended: 'Suspendu' };
const country = (c: string) => new Intl.DisplayNames(['fr'], { type: 'region' }).of(c) ?? c;
function stateOf(r: Row): Tab {
  if (r.status === 'draft') return 'draft';
  if (r.status === 'stopped' || (r.endsAt && +r.endsAt < Date.now())) return 'done';
  return +r.startsAt > Date.now() ? 'scheduled' : 'live';
}
function target(r: Row) {
  const v = r.target.values;
  const what = { all: 'Toutes', plan: v.map((x) => PLAN[x as keyof typeof PLAN] ?? x).join(' et '), country: v.map(country).join(', '), status: v.map((x) => STATUS[x] ?? x).join(', '), list: 'Choisies une à une' }[r.target.kind];
  return `${what} · ${r.agencyIds.length} agence${r.agencyIds.length > 1 ? 's' : ''}`;
}
const period = (r: Row) => `${date(r.startsAt, { day: 'numeric', month: 'short' })}${r.endsAt ? ` → ${date(r.endsAt, { day: 'numeric', month: 'short' })}` : ''}`;

/** C-31 : messages affichés dans le back-office des agences ; vues, clics et fermetures. */
export default async function Alerts({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab: t } = await searchParams;
  const admin = await requireAdmin();
  const { db } = getDb();
  const rows = await db.select().from(schema.announcements).orderBy(desc(schema.announcements.createdAt)).limit(200);
  const e = schema.announcementEvents;
  const stats = await db.select({ id: e.announcementId, kind: e.kind, n: count() }).from(e).groupBy(e.announcementId, e.kind);
  const stat = (id: string, kind: string) => stats.find((x) => x.id === id && x.kind === kind)?.n ?? 0;
  const by = (k: Tab) => rows.filter((r) => stateOf(r) === k);
  const tab: Tab = t && t in TABS ? (t as Tab) : by('live').length || !rows.length ? 'live' : by('scheduled').length ? 'scheduled' : 'draft';
  const list = by(tab);
  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb">Plateforme</div>
          <h1>Centre d&apos;alertes</h1>
          <div className="sub">Messages affichés dans l&apos;application des agences</div>
        </div>
        {admin.role === 'super_admin' && <div className="acts"><Link className="btn btn-primary btn-sm" href="/alerts/new"><HugeiconsIcon icon={Add01Icon} className="ico" />Nouveau message</Link></div>}
      </div>
      <div className="tabs2">
        {(Object.keys(TABS) as Tab[]).map((k) => (
          <Link key={k} href={`/alerts?tab=${k}`} aria-current={tab === k ? 'page' : undefined}>{TABS[k]}{(k === 'live' || k === 'scheduled') && by(k).length > 0 && <span className="cnt">{by(k).length}</span>}</Link>
        ))}
      </div>
      <div className="card">
        {list.length ? (
          <table className="tbl num">
            <thead><tr><th>Message</th><th className="hm">Cible</th><th className="hm">Période</th><th className="r">Vues</th><th className="r hm">Clics</th><th className="r hm">Fermés</th><th className="r" aria-label="Actions" /></tr></thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id}>
                  <td><b>{r.title.fr}</b><div className="muted" style={{ fontSize: 12 }}>fenêtre dans le back-office{tab === 'scheduled' ? ' · programmé' : ''}</div></td>
                  <td className="hm">{target(r)}</td>
                  <td className="hm">{period(r)}</td>
                  <td className="r">{tab === 'draft' || tab === 'scheduled' ? '—' : stat(r.id, 'view')}</td>
                  <td className="r hm">{tab === 'draft' || tab === 'scheduled' ? '—' : stat(r.id, 'click')}</td>
                  <td className="r hm">{tab === 'draft' || tab === 'scheduled' ? '—' : stat(r.id, 'dismiss')}</td>
                  <td className="r">{admin.role === 'super_admin' && <AnnouncementMenu id={r.id} state={tab} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="muted" style={{ padding: '12px 16px', margin: 0 }}>Aucun message ici.</p>
        )}
      </div>
    </>
  );
}
