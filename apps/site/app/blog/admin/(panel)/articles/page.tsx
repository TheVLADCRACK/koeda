import { and, asc, desc, eq, ilike, or, sql, type SQL } from 'drizzle-orm';
import Link from 'next/link';
import { createPost, deletePost, duplicatePost } from '../../actions/posts';
import { Confirm } from '@/components/admin/confirm';
import { db, schema } from '@/lib/db';

export const metadata = { title: 'Articles' };
const p = schema.posts;
const STATUS: Record<string, [string, string]> = { draft: ['Brouillon', 'chip-neutral'], scheduled: ['Programmé', 'chip-violet'], published: ['Publié', 'chip-success'], archived: ['Archivé', 'chip-warning'] };
const dt = (d: Date) => new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(d);
const scoreCls = (s: number) => (s >= 80 ? 'hi' : s >= 50 ? 'mid' : 'lo');

export default async function Articles({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = await searchParams;
  const conds: SQL[] = [];
  if (q.status && STATUS[q.status]) conds.push(eq(p.status, q.status as 'draft'));
  if (q.cat) conds.push(eq(p.categoryId, q.cat));
  if (q.author) conds.push(eq(p.authorId, q.author));
  if (q.q) conds.push(or(ilike(p.title, `%${q.q.replace(/[%_\\]/g, '\\$&').slice(0, 80)}%`), ilike(p.focusKeyword, `%${q.q.slice(0, 80)}%`))!);
  const views = sql<number>`(select count(*)::int from ${schema.analyticsPageviews} v where v.post_id = ${p.id} and v.day >= current_date - 30)`;
  const clicks = sql<number>`(select coalesce(sum(g.clicks), 0)::int from ${schema.searchConsoleDaily} g where g.page = '/blog/' || ${p.slug} and g.day >= current_date - 30)`;
  const order = q.sort === 'score' ? desc(p.seoScore) : q.sort === 'views' ? desc(views) : q.sort === 'title' ? asc(p.title) : desc(p.updatedAt);
  const [rows, cats, authors] = await Promise.all([
    db.select({ id: p.id, title: p.title, slug: p.slug, status: p.status, seoScore: p.seoScore, updatedAt: p.updatedAt, isTest: p.isTest, cat: schema.categories.name, views, clicks })
      .from(p).leftJoin(schema.categories, eq(schema.categories.id, p.categoryId)).where(conds.length ? and(...conds) : undefined).orderBy(order).limit(200),
    db.select({ id: schema.categories.id, name: schema.categories.name }).from(schema.categories).orderBy(asc(schema.categories.position)),
    db.select({ id: schema.authors.id, name: schema.authors.name }).from(schema.authors),
  ]);
  const acts = (r: (typeof rows)[number]) => (
    <div className="row-acts">
      <Link className="btn btn-secondary btn-xs" href={`/blog/admin/articles/${r.id}`}>Modifier</Link>
      <form action={duplicatePost.bind(null, r.id)}><button className="btn btn-secondary btn-xs" type="submit">Dupliquer</button></form>
      {r.status === 'published' && <a className="btn btn-secondary btn-xs" href={`/blog/${r.slug}`} target="_blank" rel="noopener">Voir</a>}
      <Confirm label="Supprimer" title="Supprimer cet article ?" body={`« ${r.title} » sera supprimé définitivement, avec ses versions et sa FAQ.`} action={deletePost.bind(null, r.id)} />
    </div>
  );
  return (
    <>
      <div className="ah">
        <div><h1>Articles</h1><p>{rows.length} article(s)</p></div>
        <form action={createPost}><button className="btn btn-primary btn-sm" type="submit">Nouvel article</button></form>
      </div>
      <form className="filters" method="get">
        <input className="input" type="search" name="q" placeholder="Titre ou mot-clé" defaultValue={q.q} />
        <select className="select" name="status" defaultValue={q.status ?? ''}><option value="">Tous les statuts</option>{Object.entries(STATUS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
        <select className="select" name="cat" defaultValue={q.cat ?? ''}><option value="">Toutes les catégories</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select className="select" name="author" defaultValue={q.author ?? ''}><option value="">Tous les auteurs</option>{authors.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
        <select className="select" name="sort" defaultValue={q.sort ?? ''}><option value="">Modifiés récemment</option><option value="score">Score SEO</option><option value="views">Vues (30 j)</option><option value="title">Titre</option></select>
        <button className="btn btn-secondary btn-sm" type="submit">Filtrer</button>
      </form>
      <div className="panel only-d"><div className="tw">
        <table className="t">
          <thead><tr><th>Titre</th><th>Statut</th><th>Catégorie</th><th className="r">SEO</th><th className="r">Vues 30 j</th><th className="r">Clics Google 30 j</th><th>Modifié</th><th /></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td><Link href={`/blog/admin/articles/${r.id}`}>{r.title}</Link>{r.isTest && <span className="chip chip-warning" style={{ marginLeft: 6 }}>Test</span>}</td>
                <td><span className={`chip ${STATUS[r.status]![1]}`}>{STATUS[r.status]![0]}</span></td>
                <td>{r.cat ?? '—'}</td>
                <td className="r"><span className={`score ${scoreCls(r.seoScore)}`}>{r.seoScore}</span></td>
                <td className="r">{r.views}</td>
                <td className="r">{r.clicks}</td>
                <td>{dt(r.updatedAt)}</td>
                <td>{acts(r)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div></div>
      <div className="t-cards only-m">
        {rows.map((r) => (
          <div key={r.id} className="t-card">
            <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between' }}><Link href={`/blog/admin/articles/${r.id}`} style={{ fontWeight: 600, textDecoration: 'none' }}>{r.title}</Link><span className={`score ${scoreCls(r.seoScore)}`}>{r.seoScore}</span></div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }} className="muted"><span className={`chip ${STATUS[r.status]![1]}`}>{STATUS[r.status]![0]}</span>{r.cat ?? ''} · {r.views} vues · {r.clicks} clics</div>
            {acts(r)}
          </div>
        ))}
      </div>
      {!rows.length && <p className="empty">Aucun article. Créez le premier.</p>}
    </>
  );
}
