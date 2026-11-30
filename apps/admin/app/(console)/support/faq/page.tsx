import { schema } from '@koeda/db';
import { CustomerSupportIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { asc, isNull } from 'drizzle-orm';
import Link from 'next/link';
import { FaqDrawer } from '@/components/faq-drawer';
import { SavedReplyEditor } from '@/components/support-actions';
import { getDb } from '@/lib/db';
import { requireAdmin } from '@/lib/guard';

const fold = (x: string) => x.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const words = (x: string) => fold(x).split(/\W+/).filter((w) => w.length >= 4);

/**
 * Questions sans réponse (C-17) : sujets des conversations dont aucun mot (4 lettres et plus) ne se retrouve dans une
 * question de la FAQ, regroupés par sujet. Même règle que les suggestions montrées aux agences pendant la frappe.
 */
function unanswered(subjects: string[], faq: { question: { fr: string }; category: string }[]) {
  const known = new Set(faq.flatMap((f) => words(`${f.question.fr} ${f.category}`)));
  const groups = new Map<string, { text: string; n: number }>();
  for (const sub of subjects) {
    const w = words(sub);
    if (!w.length || w.some((x) => known.has(x))) continue;
    const key = [...w].sort().slice(0, 4).join(' ');
    const g = groups.get(key) ?? { text: sub, n: 0 };
    g.n += 1;
    groups.set(key, g);
  }
  return [...groups.values()].sort((a, b) => b.n - a.n).slice(0, 30);
}

/** C-17 : FAQ montrée aux agences pendant qu'elles écrivent au support, et réponses enregistrées. */
export default async function Faq({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  await requireAdmin();
  const { db } = getDb();
  const faq = await db.select().from(schema.faqEntries).orderBy(asc(schema.faqEntries.position));
  const replies = await db.select().from(schema.savedReplies).orderBy(asc(schema.savedReplies.title));
  const subjects = (await db.select({ s: schema.supportConversations.subject }).from(schema.supportConversations).where(isNull(schema.supportConversations.partnerId))).map((x) => x.s);
  const missing = unanswered(subjects, faq);
  const categories = [...new Set(faq.map((f) => f.category))];
  const t = tab === 'replies' || tab === 'missing' ? tab : 'faq';
  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb"><Link className="link" href="/support">Plateforme</Link></div>
          <h1>FAQ</h1>
          <div className="sub">Montrée aux agences pendant qu&apos;elles écrivent au support</div>
        </div>
        <div className="acts"><FaqDrawer faq={{ id: null, category: '', position: (faq.at(-1)?.position ?? 0) + 1, qfr: '', qen: '', afr: '', aen: '', published: true }} categories={categories} /></div>
      </div>
      <div className="tabs2">
        <Link href="/support/faq" aria-current={t === 'faq' ? 'page' : undefined}>FAQ <span className="cnt">{faq.length}</span></Link>
        <Link href="/support/faq?tab=replies" aria-current={t === 'replies' ? 'page' : undefined}>Réponses enregistrées <span className="cnt">{replies.length}</span></Link>
        <Link href="/support/faq?tab=missing" aria-current={t === 'missing' ? 'page' : undefined}>Questions sans réponse {missing.length > 0 && <span className="cnt red">{missing.length}</span>}</Link>
      </div>
      {t === 'faq' ? (
        <div className="card">
          {faq.length ? (
            <table className="tbl num">
              <thead><tr><th>Question</th><th className="hm">Catégorie</th><th className="hm">Langue</th><th className="r hm">Vue</th><th className="r" aria-label="Modifier" /></tr></thead>
              <tbody>
                {faq.map((f) => (
                  <tr key={f.id}>
                    <td><b>{f.question.fr}</b>{!f.published && <span className="st ann" style={{ marginLeft: 8 }}>Masquée</span>}</td>
                    <td className="hm">{f.category}</td>
                    <td className="hm">{f.question.en && f.answer.en ? 'fr · en' : 'fr'}</td>
                    <td className="r hm">{f.views}</td>
                    <td className="r"><FaqDrawer faq={{ id: f.id, category: f.category, position: f.position, qfr: f.question.fr, qen: f.question.en, afr: f.answer.fr, aen: f.answer.en, published: f.published }} categories={categories} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="muted" style={{ padding: '12px 16px', margin: 0 }}>Aucune question pour le moment.</p>
          )}
        </div>
      ) : t === 'missing' ? (
        <div className="card">
          <div className="card-h"><h3>Questions sans réponse</h3><span className="cap" style={{ margin: 0 }}>sujets des conversations sans question proche dans la FAQ</span></div>
          <div className="feed2">
            {missing.map((x) => (
              <div key={x.text}>
                <span className="fi"><HugeiconsIcon icon={CustomerSupportIcon} className="ico" style={{ width: 15, height: 15 }} /></span>
                <div className="grow"><b>« {x.text} »</b><div className="muted">posée {x.n} fois · aucune réponse dans la FAQ</div></div>
                <FaqDrawer faq={{ id: null, category: '', position: (faq.at(-1)?.position ?? 0) + 1, qfr: x.text, qen: '', afr: '', aen: '', published: true }} categories={categories} label="Créer la question" />
              </div>
            ))}
            {!missing.length && <p className="muted" style={{ padding: '12px 16px', margin: 0 }}>Toutes les questions posées trouvent une réponse proche dans la FAQ.</p>}
          </div>
        </div>
      ) : (
        <div className="card">
          <div className="card-h"><h3>Réponses enregistrées</h3><span className="cap" style={{ margin: 0 }}>réutilisables dans la boîte de réception</span></div>
          {replies.map((r) => <SavedReplyEditor key={r.id} id={r.id} title={r.title} body={r.body} />)}
          <SavedReplyEditor id={null} title="" body="" />
        </div>
      )}
    </>
  );
}
