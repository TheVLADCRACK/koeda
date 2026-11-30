import Link from 'next/link';
import { desc, eq } from 'drizzle-orm';
import { setContactStatus } from '../../actions/manage';
import { db, schema, } from '@/lib/db';

export const metadata = { title: 'Demandes' };
const ST = { new: ['Nouvelle', 'chip-danger'], contacted: ['Contactée', 'chip-info'], converted: ['Convertie', 'chip-success'], dropped: ['Sans suite', 'chip-neutral'] } as const;
type S = keyof typeof ST;

export default async function Requests({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const { s } = await searchParams;
  const filter = s && s in ST ? (s as S) : undefined;
  const rows = await db.select().from(schema.contactRequests).where(filter ? eq(schema.contactRequests.status, filter) : undefined).orderBy(desc(schema.contactRequests.createdAt)).limit(300);
  const dt = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });
  return (
    <>
      <div className="ah"><div><h1>Demandes de démo</h1><p>Formulaire de contact du site. Écrivez sur WhatsApp en un clic.</p></div>
        <nav className="seg-l"><Link href="/blog/admin/demandes" className={!filter ? 'on' : ''}>Toutes</Link>{(Object.keys(ST) as S[]).map((k) => <Link key={k} href={`?s=${k}`} className={filter === k ? 'on' : ''}>{ST[k][0]}</Link>)}</nav>
      </div>
      <div className="t-cards">
        {rows.map((r) => (
          <div key={r.id} className="t-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <b>{r.name} · {r.company}</b><span className={`chip ${ST[r.status as S][1]}`}>{ST[r.status as S][0]}</span>
            </div>
            <span className="muted">{r.city}, {r.country} · {r.drivers} livreur(s) · {dt.format(r.createdAt)}</span>
            {r.message && <p style={{ margin: 0 }}>{r.message}</p>}
            <div className="row-acts">
              <a className="btn btn-wa btn-xs" href={`https://wa.me/${r.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(`Bonjour ${r.name}, c’est l’équipe Koeda suite à votre demande de démonstration.`)}`} target="_blank" rel="noopener">WhatsApp {r.whatsapp}</a>
              {(Object.keys(ST) as S[]).filter((k) => k !== r.status).map((k) => (
                <form key={k} action={setContactStatus.bind(null, r.id, k, undefined)}><button className="btn btn-secondary btn-xs" type="submit">{ST[k][0]}</button></form>
              ))}
            </div>
          </div>
        ))}
        {!rows.length && <p className="empty">Aucune demande.</p>}
      </div>
    </>
  );
}
