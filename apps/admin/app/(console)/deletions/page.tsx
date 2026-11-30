import { schema } from '@koeda/db';
import { desc, eq } from 'drizzle-orm';
import Link from 'next/link';
import { CancelDeletion, DeletionDialog } from '@/components/deletion';
import { getDb } from '@/lib/db';
import { date } from '@/lib/format';
import { requireAdmin } from '@/lib/guard';

const STEP: Record<string, [string, string]> = { code: ['Code e-mail', 'aff'], scheduled: ['Programmée', 'ech'], cancelled: ['Annulée', 'ann'], done: ['Exécutée', 'ann'] };
const hm = (d: Date) => `${date(d, { day: 'numeric', month: 'short' })} à ${new Intl.DateTimeFormat('fr', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Douala' }).format(d).replace(':', ' h ')}`;

/** C-22 : demandes de suppression définitive (super admin) ; trois validations puis 7 jours annulables. */
export default async function Deletions({ searchParams }: { searchParams: Promise<{ agency?: string }> }) {
  const { agency } = await searchParams;
  const admin = await requireAdmin('super');
  const { db } = getDb();
  const d_ = schema.deletionRequests;
  const rows = await db.select().from(d_).orderBy(desc(d_.createdAt)).limit(100);
  const target = agency && /^[0-9a-f-]{36}$/i.test(agency) ? (await db.select({ id: schema.agencies.id, name: schema.agencies.name }).from(schema.agencies).where(eq(schema.agencies.id, agency)))[0] : undefined;
  const open = target ? rows.find((r) => r.agencyId === target.id && r.status === 'code') : undefined;
  const scheduled = rows.filter((r) => r.status === 'scheduled').length;
  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb"><Link className="link" href="/agencies">Pilotage</Link></div>
          <h1>Demandes de suppression</h1>
          <div className="sub">{scheduled} suppression{scheduled > 1 ? 's' : ''} programmée{scheduled > 1 ? 's' : ''} · exécutées par la tâche de nuit (3 h) à l&apos;échéance</div>
        </div>
      </div>
      <div className="card">
        {rows.length ? (
          <table className="tbl num">
            <thead><tr><th>Agence</th><th className="hm">Demandée</th><th>Étape</th><th className="hm">Exécution</th><th className="r" aria-label="Action" /></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.agencyId ? <Link href={`/agencies/${r.agencyId}`}><b>{r.agencyName}</b></Link> : <b>{r.agencyName}</b>}<div className="muted" style={{ fontSize: 12 }}>« {r.reason} »</div></td>
                  <td className="hm">{date(r.createdAt, { day: 'numeric', month: 'short' })} · {r.requestedByName}</td>
                  <td><span className={`st ${STEP[r.status]?.[1] ?? ''}`}>{STEP[r.status]?.[0] ?? r.status}</span></td>
                  <td className="hm">{r.executeAt && r.status === 'scheduled' ? hm(r.executeAt) : r.cancelledAt ? `annulée le ${date(r.cancelledAt, { day: 'numeric', month: 'short' })}` : '—'}</td>
                  <td className="r">
                    {r.status === 'code' && r.agencyId && <DeletionDialog agency={{ id: r.agencyId, name: r.agencyName }} email={admin.email} startAt={2} requestId={r.id} />}
                    {(r.status === 'code' || r.status === 'scheduled') && <CancelDeletion id={r.id} name={r.agencyName} />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="muted" style={{ padding: '12px 16px', margin: 0 }}>Aucune demande de suppression.</p>
        )}
      </div>
      {target && <DeletionDialog key={target.id} agency={target} email={admin.email} pending startAt={open ? 2 : 0} requestId={open?.id ?? null} />}
    </>
  );
}
