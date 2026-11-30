import { desc, eq } from 'drizzle-orm';
import { headers } from 'next/headers';
import { revokeSession, saveAuthor, setExcludeStats } from '../../actions/manage';
import { ensureAuthor } from '../../actions/posts';
import { ActionForm } from '@/components/admin/action-form';
import { requireAdmin } from '@/lib/admin';
import { auth } from '@/lib/auth';
import { db, schema } from '@/lib/db';
import { deviceOf } from '@/lib/request';

export const metadata = { title: 'Compte et sessions' };
type Sess = { id: string; token: string; userAgent?: string | null; createdAt: string | Date; expiresAt: string | Date };
const STEPS: Record<string, string> = { password: 'Mot de passe', code: 'Code e-mail', reset: 'Réinitialisation', 'reset-request': 'Demande de code' };
const dt = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' });

export default async function Account() {
  const a = await requireAdmin();
  await headers();
  const authorId = await ensureAuthor(a);
  const [[author], sessions, mfa, log] = await Promise.all([
    db.select().from(schema.authors).where(eq(schema.authors.id, authorId)),
    (auth().listSessions() as Promise<{ data?: Sess[] | null }>).then((r) => r.data ?? []).catch((): Sess[] => []),
    db.select().from(schema.adminMfaSessions).where(eq(schema.adminMfaSessions.email, a.email)),
    db.select().from(schema.adminLoginLog).where(eq(schema.adminLoginLog.email, a.email)).orderBy(desc(schema.adminLoginLog.createdAt)).limit(30),
  ]);
  const verified = new Set(mfa.map((m) => m.sessionId));
  return (
    <>
      <div className="ah"><div><h1>Compte et sessions</h1><p>{a.email}</p></div></div>
      <div className="split">
        <div className="stack">
          <div className="panel">
            <div className="panel-h">Sessions actives</div>
            <div className="tw"><table className="t">
              <thead><tr><th>Appareil</th><th>Ouverte le</th><th>Expire le</th><th>Code vérifié</th><th /></tr></thead>
              <tbody>{sessions.map((s) => {
                const d = deviceOf(s.userAgent ?? '');
                return (
                  <tr key={s.id}><td>{d.browser} · {d.os}{s.id === a.sessionId && <span className="chip chip-accent" style={{ marginLeft: 6 }}>Cette session</span>}</td><td>{dt.format(new Date(s.createdAt))}</td><td>{dt.format(new Date(s.expiresAt))}</td><td>{verified.has(s.id) ? 'Oui' : 'Non'}</td>
                    <td>{s.id !== a.sessionId && <form action={revokeSession.bind(null, s.token, s.id)}><button className="btn btn-secondary btn-xs">Déconnecter</button></form>}</td></tr>
                );
              })}</tbody>
            </table></div>
          </div>
          <div className="panel">
            <div className="panel-h">Journal de connexion</div>
            <div className="tw"><table className="t">
              <thead><tr><th>Date</th><th>Étape</th><th>Résultat</th><th>Adresse IP (tronquée)</th><th>Appareil</th></tr></thead>
              <tbody>{log.map((l) => <tr key={l.id}><td>{dt.format(l.createdAt)}</td><td>{STEPS[l.step] ?? l.step}</td><td><span className={`chip ${l.ok ? 'chip-success' : 'chip-danger'}`}>{l.ok ? 'Réussi' : 'Échec'}</span></td><td>{l.ipPrefix}</td><td>{l.device}</td></tr>)}</tbody>
            </table></div>
          </div>
        </div>
        <div className="stack">
          <div className="panel"><div className="panel-h">Statistiques</div><div className="panel-b">
            <form action={setExcludeStats.bind(null, !a.excludeFromStats)}>
              <p className="muted" style={{ marginTop: 0 }}>{a.excludeFromStats ? 'Vos visites ne sont pas comptées sur cet appareil.' : 'Vos visites sont comptées.'}</p>
              <button className="btn btn-secondary btn-sm">{a.excludeFromStats ? 'Me compter à nouveau' : 'Ne pas me compter'}</button>
            </form>
          </div></div>
          <div className="panel"><div className="panel-h">Profil d’auteur (affiché sur les articles)</div><div className="panel-b">
            <ActionForm action={saveAuthor}>
              <div className="field"><label>Nom affiché</label><input className="input" name="name" defaultValue={author?.name} required /></div>
              <div className="field"><label>Adresse (slug)</label><input className="input" name="slug" defaultValue={author?.slug} /></div>
              <div className="field"><label>Rôle</label><input className="input" name="role" defaultValue={author?.role ?? ''} placeholder="Fondateur de Koeda" /></div>
              <div className="field"><label>Courte biographie</label><textarea className="textarea" name="bio" defaultValue={author?.bio ?? ''} maxLength={600} /></div>
              <div className="field"><label>Profils publics (https://…, un par ligne)</label><textarea className="textarea" name="sameAs" defaultValue={author?.sameAs.join('\n')} /></div>
            </ActionForm>
          </div></div>
        </div>
      </div>
    </>
  );
}
