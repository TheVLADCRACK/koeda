import Link from 'next/link';
import { mediaBest, mediaSrcSet, type PostCard as Card } from '@/lib/blog';

const date = (d: Date | null) => (d ? new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(d) : '');

export function PostCard({ post, priority = false }: { post: Card; priority?: boolean }) {
  return (
    <article className="pcard rv">
      <Link href={`/blog/${post.slug}`} className="pcard-a">
        <div className="pcard-img">
          {post.cover?.key ? (
            <img src={mediaBest(post.cover, 800)} srcSet={mediaSrcSet(post.cover)} sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw" alt={post.cover.alt} width={post.cover.width ?? undefined} height={post.cover.height ?? undefined} loading={priority ? 'eager' : 'lazy'} decoding="async" />
          ) : (
            <span className="pcard-ph" aria-hidden="true">{post.title.slice(0, 1)}</span>
          )}
        </div>
        <div className="pcard-b">
          {post.categoryName && <span className="chip chip-accent">{post.categoryName}</span>}
          <h3>{post.title}</h3>
          <p>{post.excerpt}</p>
          <span className="pcard-m">{date(post.publishedAt)} · {post.readingMinutes} min de lecture</span>
        </div>
      </Link>
    </article>
  );
}

export function PostGrid({ posts }: { posts: Card[] }) {
  return <div className="pgrid">{posts.map((p, i) => <PostCard key={p.id} post={p} priority={i < 2} />)}</div>;
}

export function Pager({ page, pages, base, query = false }: { page: number; pages: number; base: string; query?: boolean }) {
  if (pages <= 1) return null;
  const to = (n: number) => (n === 1 ? base : query ? `${base}?page=${n}` : `${base}/page/${n}`);
  return (
    <nav className="pager" aria-label="Pagination">
      {page > 1 && <Link className="btn btn-secondary" href={to(page - 1)} rel="prev">Articles plus récents</Link>}
      <span className="muted">Page {page} sur {pages}</span>
      {page < pages && <Link className="btn btn-secondary" href={to(page + 1)} rel="next">Articles plus anciens</Link>}
    </nav>
  );
}
