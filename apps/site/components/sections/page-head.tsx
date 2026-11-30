import Link from 'next/link';
import type { ReactNode } from 'react';

/** En-tête des pages intérieures (fil d'Ariane, titre, chapeau). */
export function PageHead({ title, sub, crumbs = [], center = false, children }: { title: string; sub?: string; crumbs?: [string, string][]; center?: boolean; children?: ReactNode }) {
  return (
    <section className={`page-head${center ? ' center' : ''}`}>
      <div className="wrap">
        {crumbs.length > 0 && <ol className="crumbs">{crumbs.map(([n, h]) => <li key={h}><Link href={h}>{n}</Link></li>)}</ol>}
        <h1 className="h-display">{title}</h1>
        {sub && <p className="lead">{sub}</p>}
        {children}
      </div>
    </section>
  );
}
