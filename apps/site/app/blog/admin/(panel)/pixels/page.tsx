import { desc } from 'drizzle-orm';
import { clearPixelToken, savePixel, testPixels } from '../../actions/manage';
import { ActionButton, ActionForm } from '@/components/admin/action-form';
import { db, schema } from '@/lib/db';
import { PLATFORMS } from '@/lib/pixels';

export const metadata = { title: 'Pixels et conversions' };
const EVENTS = 'PageView, ViewContent, Lead (démo, WhatsApp), CompleteRegistration (compte confirmé par l’app), Download (APK)';

export default async function Pixels() {
  const [rows, log] = await Promise.all([db.select().from(schema.pixels), db.select().from(schema.conversionDispatchLog).orderBy(desc(schema.conversionDispatchLog.createdAt)).limit(30)]);
  const by = new Map(rows.map((r) => [r.platform, r]));
  const dt = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'medium' });
  return (
    <>
      <div className="ah"><div><h1>Pixels et API de conversion</h1><p>Chargés seulement après « Tout accepter » dans le bandeau cookies. Chaque conversion part du navigateur et du serveur avec le même identifiant (déduplication). Événements : {EVENTS}.</p></div>
        <ActionButton label="Envoyer un événement de test" action={testPixels} className="btn btn-secondary btn-sm" />
      </div>
      <div className="stack">
        {PLATFORMS.map((p) => {
          const r = by.get(p.id);
          return (
            <details key={p.id} className="panel" open={r?.enabled}>
              <summary className="panel-h" style={{ cursor: 'pointer' }}>{p.name}<span className={`chip ${r?.enabled ? 'chip-success' : 'chip-neutral'}`}>{r?.enabled ? 'Activé' : 'Désactivé'}</span></summary>
              <div className="panel-b">
                <ActionForm action={savePixel}>
                  <input type="hidden" name="platform" value={p.id} />
                  <div className="form-grid two">
                    <div className="field"><label>{p.idLabel}</label><input className="input" name="pixelId" defaultValue={r?.pixelId ?? ''} autoComplete="off" /></div>
                    <div className="field"><label>{p.tokenLabel}</label><input className="input" name="token" type="password" autoComplete="new-password" placeholder={r?.tokenLast4 ? `Configuré · se termine par ${r.tokenLast4}` : 'Non configuré'} /><span className="help">Chiffré (AES-256-GCM), jamais réaffiché. Laisser vide pour conserver.</span></div>
                    {p.id === 'linkedin' && <div className="field"><label>Identifiant de la règle de conversion</label><input className="input" name="conversionRule" defaultValue={r?.extra.conversionRule ?? ''} /></div>}
                    <div className="field"><label>Code d’événement de test</label><input className="input" name="testCode" defaultValue={r?.testCode ?? ''} /></div>
                  </div>
                  <label className="chk"><input type="checkbox" name="enabled" defaultChecked={r?.enabled} /> Activé</label>
                  <label className="chk"><input type="checkbox" name="testMode" defaultChecked={r?.testMode} /> Mode test</label>
                </ActionForm>
                {r?.tokenLast4 && <form action={clearPixelToken.bind(null, p.id)} style={{ marginTop: 8 }}><button className="link-btn">Effacer le jeton</button></form>}
              </div>
            </details>
          );
        })}
        <div className="panel">
          <div className="panel-h">Derniers envois serveur</div>
          <div className="tw"><table className="t">
            <thead><tr><th>Date</th><th>Plateforme</th><th>Événement</th><th>Résultat</th><th>Réponse</th></tr></thead>
            <tbody>{log.map((l) => <tr key={l.id}><td>{dt.format(l.createdAt)}</td><td>{l.platform}</td><td><code style={{ fontSize: 11 }}>{l.eventId.slice(0, 18)}</code></td><td><span className={`chip ${l.ok ? 'chip-success' : 'chip-danger'}`}>{l.status ?? 'erreur'}</span></td><td style={{ maxWidth: 360, fontSize: 12, wordBreak: 'break-all' }}>{l.response}</td></tr>)}
              {!log.length && <tr><td colSpan={5} className="muted">Aucun envoi.</td></tr>}</tbody>
          </table></div>
        </div>
      </div>
    </>
  );
}
