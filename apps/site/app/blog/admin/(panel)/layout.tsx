import { count, eq } from 'drizzle-orm';
import Link from 'next/link';
import { logout } from '../actions/auth';
import { BottomNav, SideNav } from '@/components/admin/nav';
import { Logo } from '@/components/ui/logo';
import { requireAdmin } from '@/lib/admin';
import { db, schema } from '@/lib/db';

export default async function Panel({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const [[demandes], [liens]] = await Promise.all([
    db.select({ n: count() }).from(schema.contactRequests).where(eq(schema.contactRequests.status, 'new')),
    db.select({ n: count() }).from(schema.brokenLinks),
  ]);
  const badges = { '/blog/admin/demandes': demandes?.n ?? 0, '/blog/admin/redirections': liens?.n ?? 0 };
  return (
    <div className="adm">
      <aside className="adm-side">
        <Link href="/blog/admin" className="adm-brand"><Logo /><span>Admin</span></Link>
        <SideNav badges={badges} />
        <div className="adm-me">
          <span className="av-s">{admin.email.slice(0, 1).toUpperCase()}</span>
          <span className="adm-me-e">{admin.email}</span>
          <form action={logout}><button className="link-btn" type="submit">Déconnexion</button></form>
        </div>
      </aside>
      <div className="adm-main">
        <header className="adm-top">
          <Link href="/blog/admin" className="adm-brand-m"><Logo /></Link>
          <a href="/" target="_blank" rel="noopener" className="btn btn-secondary btn-sm">Voir le site</a>
          <form action={logout} className="adm-top-out"><button className="btn btn-secondary btn-sm" type="submit">Déconnexion</button></form>
        </header>
        <main className="adm-page">{children}</main>
      </div>
      <BottomNav badges={badges} />
    </div>
  );
}
