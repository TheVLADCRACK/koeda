import { schema } from '@koeda/db';
import { asc } from 'drizzle-orm';
import Link from 'next/link';
import { FaqEditor, NewFaq, SavedReplyEditor } from '@/components/support-actions';
import { getDb } from '@/lib/db';
import { requireAdmin } from '@/lib/guard';

/** C-17 : FAQ montrée aux agences pendant qu'elles écrivent au support, et réponses enregistrées. */
export default async function Faq() {
  await requireAdmin();
  const { db } = getDb();
  const faq = await db.select().from(schema.faqEntries).orderBy(asc(schema.faqEntries.position));
  const replies = await db.select().from(schema.savedReplies).orderBy(asc(schema.savedReplies.title));
  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb"><Link className="link" href="/support">Support</Link></div>
          <h1>FAQ et réponses enregistrées</h1>
          <p className="sub">Montrée aux agences pendant qu&apos;elles écrivent au support ; publiée aussitôt, sans redéploiement.</p>
        </div>
        <NewFaq />
      </div>
      <div className="kpis" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
        <div className="kpi2"><div className="t">FAQ</div><div className="v num">{faq.length}</div></div>
        <div className="kpi2"><div className="t">Réponses enregistrées</div><div className="v num">{replies.length}</div></div>
        <div className="kpi2"><div className="t">Questions ouvertes</div><div className="v num">{faq.reduce((a, f) => a + f.views, 0)}</div><div className="d muted">réponses lues par les agences</div></div>
      </div>
      <div className="money-grid">
        <section className="card">
          {faq.map((f) => (
            <details key={f.id} className="row" style={{ display: 'block' }}>
              <summary style={{ cursor: 'pointer', listStyle: 'none', display: 'flex', gap: 8, alignItems: 'center' }}>
                <b style={{ flex: 1 }}>{f.question.fr}</b>
                <span className="muted" style={{ fontSize: 12 }}>{f.category} · {f.question.en ? 'fr · en' : 'fr'} · {f.views} vues</span>
                {!f.published && <span className="st">Masquée</span>}
              </summary>
              <div style={{ marginTop: 10 }}>
                <FaqEditor faq={{ id: f.id, category: f.category, position: f.position, qfr: f.question.fr, qen: f.question.en, afr: f.answer.fr, aen: f.answer.en, published: f.published }} />
              </div>
            </details>
          ))}
        </section>
        <section className="card">
          <div className="card-h"><h2>Réponses enregistrées</h2></div>
          {replies.map((r) => <SavedReplyEditor key={r.id} id={r.id} title={r.title} body={r.body} />)}
          <SavedReplyEditor id={null} title="" body="" />
        </section>
      </div>
    </>
  );
}
