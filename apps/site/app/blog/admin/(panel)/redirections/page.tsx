import { desc, eq } from 'drizzle-orm';
import Link from 'next/link';
import { addRedirect, deleteRedirect, ignoreNotFound } from '../../actions/manage';
import { ActionForm } from '@/components/admin/action-form';
import { Confirm } from '@/components/admin/confirm';
import { db, schema } from '@/lib/db';

export const metadata = { title: 'Redirections et liens' };
const dt = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short' });

export default async function Redirects() {
  const [redirects, nf, broken] = await Promise.all([
    db.select().from(schema.redirects).orderBy(desc(schema.redirects.createdAt)).limit(300),
    db.select().from(schema.notFoundLog).orderBy(desc(schema.notFoundLog.hits)).limit(100),
    db.select({ id: schema.brokenLinks.id, url: schema.brokenLinks.url, status: schema.brokenLinks.status, error: schema.brokenLinks.error, postId: schema.posts.id, title: schema.posts.title })
      .from(schema.brokenLinks).innerJoin(schema.posts, eq(schema.posts.id, schema.brokenLinks.postId)).limit(200),
  ]);
  return (
    <>
      <div className="ah"><div><h1>Redirections et liens</h1><p>301 créées automatiquement quand une adresse change, sans chaîne de redirections. Liens vérifiés chaque semaine.</p></div></div>
      <div className="split">
        <div className="stack">
          <div className="panel">
            <div className="panel-h">Liens cassés dans les articles ({broken.length})</div>
            <div className="tw"><table className="t">
              <thead><tr><th>Article</th><th>Lien</th><th>Résultat</th><th /></tr></thead>
              <tbody>{broken.map((b) => <tr key={b.id}><td>{b.title}</td><td style={{ wordBreak: 'break-all' }}>{b.url}</td><td>{b.status ?? b.error}</td><td><Link className="btn btn-secondary btn-xs" href={`/blog/admin/articles/${b.postId}`}>Corriger</Link></td></tr>)}
                {!broken.length && <tr><td colSpan={4} className="muted">Aucun lien cassé détecté.</td></tr>}</tbody>
            </table></div>
          </div>
          <div className="panel">
            <div className="panel-h">Pages introuvables (404) réelles</div>
            <div className="tw"><table className="t">
              <thead><tr><th>Adresse</th><th className="r">Visites</th><th>Dernière</th><th /></tr></thead>
              <tbody>{nf.map((n) => (
                <tr key={n.path}><td style={{ wordBreak: 'break-all' }}>{n.path}</td><td className="r">{n.hits}</td><td>{dt.format(n.lastAt)}</td>
                  <td><div className="row-acts">
                    <details><summary className="btn btn-secondary btn-xs">Rediriger</summary><ActionForm action={addRedirect} submit="Créer"><input type="hidden" name="from" value={n.path} /><input className="input" name="to" placeholder="/blog/nouvel-article" required /></ActionForm></details>
                    <form action={ignoreNotFound.bind(null, n.path)}><button className="btn btn-secondary btn-xs">Ignorer</button></form>
                  </div></td></tr>
              ))}{!nf.length && <tr><td colSpan={4} className="muted">Aucune 404 enregistrée.</td></tr>}</tbody>
            </table></div>
          </div>
          <div className="panel">
            <div className="panel-h">Redirections ({redirects.length})</div>
            <div className="tw"><table className="t">
              <thead><tr><th>De</th><th>Vers</th><th>Origine</th><th className="r">Utilisations</th><th /></tr></thead>
              <tbody>{redirects.map((r) => (
                <tr key={r.id}><td style={{ wordBreak: 'break-all' }}>{r.fromPath}</td><td style={{ wordBreak: 'break-all' }}>{r.toPath}</td><td>{r.origin === 'auto' ? 'Automatique' : 'Manuelle'}</td><td className="r">{r.hits}</td>
                  <td><Confirm label="Supprimer" title="Supprimer cette redirection ?" body={`${r.fromPath} renverra une 404.`} action={deleteRedirect.bind(null, r.id)} /></td></tr>
              ))}</tbody>
            </table></div>
          </div>
        </div>
        <div className="panel"><div className="panel-h">Nouvelle redirection</div><div className="panel-b">
          <ActionForm action={addRedirect} submit="Créer">
            <div className="field"><label>De (ancien chemin)</label><input className="input" name="from" placeholder="/blog/ancienne-adresse" required /></div>
            <div className="field"><label>Vers</label><input className="input" name="to" placeholder="/blog/nouvelle-adresse" required /></div>
          </ActionForm>
        </div></div>
      </div>
    </>
  );
}
