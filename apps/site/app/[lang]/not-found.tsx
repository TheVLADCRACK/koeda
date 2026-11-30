import Link from 'next/link';
import { NotFoundLog } from '@/components/layout/not-found-log';
import { dict } from '@/content';

export default function NotFound() {
  const t = dict('fr').notFound;
  return (
    <section className="sec status-page">
      <div className="wrap center" style={{ maxWidth: 640 }}>
        <p className="nf-code num" aria-hidden="true">404</p>
        <h1 className="h-sec">{t.title}</h1>
        <p className="lead center">{t.body}</p>
        <div className="hero-cta" style={{ justifyContent: 'center' }}>
          <Link className="btn btn-primary" href="/">{t.home}</Link>
          <Link className="btn btn-secondary" href="/blog">{t.blog}</Link>
          <Link className="btn btn-secondary" href="/aide">{t.help}</Link>
        </div>
        <NotFoundLog />
      </div>
    </section>
  );
}
