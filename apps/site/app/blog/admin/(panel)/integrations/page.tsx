import { deleteIntegration, saveIntegration, testIntegration } from '../../actions/manage';
import { ActionButton, ActionForm } from '@/components/admin/action-form';
import { Confirm } from '@/components/admin/confirm';
import { db, schema } from '@/lib/db';
import { env } from '@/lib/env';

export const metadata = { title: 'Intégrations' };

export default async function Integrations() {
  const rows = await db.select({ key: schema.integrations.key, last4: schema.integrations.last4, meta: schema.integrations.meta, updatedAt: schema.integrations.updatedAt }).from(schema.integrations);
  const by = new Map(rows.map((r) => [r.key, r]));
  const status = (k: string, envSet: boolean) => {
    const r = by.get(k);
    return r ? <span className="chip chip-success">Configurée · …{r.last4}</span> : envSet ? <span className="chip chip-info">Valeur du .env</span> : <span className="chip chip-neutral">Non configurée</span>;
  };
  const cards = [
    {
      key: 'ai', title: 'Rédaction assistée par IA', env: Boolean(env().AI_API_KEY), test: true,
      body: 'Clé API Anthropic (Claude). Utilisée seulement dans l’éditeur, à votre demande.',
      fields: <><div className="field"><label>Clé API</label><input className="input" name="secret" type="password" autoComplete="new-password" placeholder="sk-ant-…" /></div><div className="field"><label>Modèle (facultatif)</label><input className="input" name="model" defaultValue={by.get('ai')?.meta.model ?? ''} placeholder="claude-opus-5-5" /></div></>,
    },
    {
      key: 'search_console', title: 'Google Search Console', env: Boolean(env().GSC_SERVICE_ACCOUNT_JSON), test: true,
      body: 'Compte de service Google ajouté comme utilisateur de la propriété. Synchronisation chaque nuit (clics, impressions, CTR, position par article).',
      fields: <><div className="field"><label>Propriété</label><input className="input" name="siteUrl" defaultValue={by.get('search_console')?.meta.siteUrl ?? env().GSC_SITE_URL ?? ''} placeholder="sc-domain:koeda.nerix.site" /></div><div className="field"><label>JSON du compte de service</label><textarea className="textarea" name="secret" placeholder='{"type":"service_account", …}' /></div></>,
    },
    {
      key: 'email', title: 'Notifications par e-mail (SendPulse)', env: Boolean(env().EMAIL_API_SECRET), test: false,
      body: 'Facultatif : e-mail à chaque nouvelle demande de démo. Les e-mails de connexion de l’admin sont envoyés par Neon Auth.',
      fields: <><div className="field"><label>ID de l’API</label><input className="input" name="apiId" defaultValue={by.get('email')?.meta.apiId ?? ''} /></div><div className="field"><label>Secret de l’API</label><input className="input" name="secret" type="password" autoComplete="new-password" /></div></>,
    },
  ];
  return (
    <>
      <div className="ah"><div><h1>Intégrations</h1><p>Clés chiffrées en AES-256-GCM avec SITE_ENCRYPTION_KEY ; elles ne sont jamais renvoyées au navigateur (seulement « configurée » et les 4 derniers caractères).</p></div></div>
      <div className="stack">
        {cards.map((c) => (
          <div key={c.key} className="panel">
            <div className="panel-h">{c.title}{status(c.key, c.env)}</div>
            <div className="panel-b stack">
              <p className="muted" style={{ margin: 0 }}>{c.body}</p>
              <ActionForm action={saveIntegration}><input type="hidden" name="key" value={c.key} />{c.fields}</ActionForm>
              <div className="row-acts">
                {c.test && <ActionButton label="Tester la connexion" action={testIntegration.bind(null, c.key)} />}
                {by.has(c.key) && <Confirm label="Supprimer la clé" title="Supprimer cette clé ?" body="L’intégration sera désactivée (sauf valeur de repli dans le .env)." action={deleteIntegration.bind(null, c.key)} />}
              </div>
            </div>
          </div>
        ))}
        <div className="panel"><div className="panel-h">Turnstile, IndexNow</div><div className="panel-b muted">Clés lues dans le .env du site (NEXT_PUBLIC_TURNSTILE_SITE_KEY, TURNSTILE_SECRET_KEY, INDEXNOW_KEY). IndexNow : {env().INDEXNOW_KEY ? 'configuré' : 'non configuré'}.</div></div>
      </div>
    </>
  );
}
