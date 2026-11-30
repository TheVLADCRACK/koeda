import Link from 'next/link';
import { categoriesWithCounts, listPosts } from '@/lib/blog';
import { dict } from '@/content';
import { Pager, PostGrid } from './post-card';

/** Liste du blog (page 1, pages suivantes, recherche). */
export async function BlogIndex({ page, q }: { page: number; q?: string }) {
  const t = dict('fr').blog;
  const [{ rows, pages }, cats] = await Promise.all([listPosts({ page, q }), categoriesWithCounts()]);
  return (
    <>
      <section className="page-head">
        <div className="wrap">
          <h1 className="h-display">{t.title}</h1>
          <p className="lead">{t.sub}</p>
          <form action="/blog" method="get" role="search" className="bsearch">
            <label htmlFor="bq" className="sr-only">{t.search}</label>
            <input id="bq" name="q" type="search" className="input" placeholder={t.search} defaultValue={q} maxLength={80} enterKeyHint="search" />
            <button className="btn btn-primary" type="submit">OK</button>
          </form>
          {cats.some((c) => c.n > 0) && (
            <nav className="bcats" aria-label={t.categories}>
              <Link href="/blog" className="chip chip-neutral">{t.all}</Link>
              {cats.filter((c) => c.n > 0).map((c) => <Link key={c.slug} href={`/blog/categorie/${c.slug}`} className="chip chip-neutral">{c.name} · {c.n}</Link>)}
            </nav>
          )}
        </div>
      </section>
      <section className="sec" style={{ paddingTop: 32 }}>
        <div className="wrap">
          {rows.length ? <PostGrid posts={rows} /> : <p className="empty">{q ? t.noResult : t.empty}</p>}
          {!q && <Pager page={page} pages={pages} base="/blog" />}
        </div>
      </section>
    </>
  );
}
