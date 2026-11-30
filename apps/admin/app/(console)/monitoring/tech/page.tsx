import { InformationCircleIcon, Upload01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import Link from 'next/link';
import { WorkerButton } from '@/components/worker-actions';
import { workerJobs } from '@/lib/data';
import { requireAdmin } from '@/lib/guard';
import appPkg from '../../../../../app/package.json';
import driverPkg from '../../../../../driver/package.json';

// Tâches réellement exécutées par le worker (apps/worker) ; les autres tâches du CDC (8.17.11 bis) s'ajouteront ici.
const JOBS = { 'payments.recheck': 'Contrôle des paiements · 2 min', 'deletions.execute': 'Suppressions d’agence · 03 h', 'monitor.purge': 'Nettoyage des mesures · 04 h 30' } as const;
const STATE: Record<string, string> = { completed: 'réussie', failed: 'en échec', active: 'en cours', created: 'en file', retry: 'réussie après relance', cancelled: 'annulée' };
const dur = (n: number | null) => (n === null ? null : n < 1000 ? `${n} ms` : n < 60_000 ? `${Math.round(n / 1000)} s` : `${Math.round(n / 60_000)} min`);
const when = (d: Date) => new Intl.DateTimeFormat('fr', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Douala' }).format(new Date(d));

/** C-34 : pilotage technique. État lu dans pg-boss ; chaque action part au worker et est journalisée. */
export default async function Tech() {
  await requireAdmin('super');
  const w = await workerJobs();
  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb"><Link className="link" href="/monitoring">Plateforme</Link></div>
          <h1>Pilotage technique</h1>
          <div className="sub">Gérer l&apos;application sans intervenir sur le serveur</div>
        </div>
      </div>
      {!w && <div className="banner info" style={{ marginBottom: 16 }}><HugeiconsIcon icon={InformationCircleIcon} className="ico ic-in" /> Le worker n&apos;a encore jamais démarré sur cet environnement (npm run dev:worker en local) : ses tâches s&apos;afficheront ici dès sa mise en route.</div>}
      <div className="lgrid">
        <div className="card">
          <div className="card-h"><h3>Tâches planifiées</h3></div>
          <table className="tbl num">
            <thead><tr><th>Tâche</th><th>Dernière</th><th className="r" aria-label="Action" /></tr></thead>
            <tbody>
              {(Object.keys(JOBS) as (keyof typeof JOBS)[]).map((j) => {
                const last = w?.last.get(j);
                return (
                  <tr key={j}>
                    <td>{JOBS[j]}</td>
                    <td className={last?.state === 'failed' ? undefined : 'muted'} style={last?.state === 'failed' ? { color: 'var(--danger-text)' } : undefined} title={last ? when(last.at) : undefined}>{last ? [dur(last.ms), STATE[last.state] ?? last.state].filter(Boolean).join(' · ') : 'jamais exécutée'}</td>
                    <td className="r" style={{ whiteSpace: 'nowrap' }}>{w && <WorkerButton job={j} label="Lancer" />}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="card">
          <div className="card-h"><h3>Files de travail</h3>{!!w?.failed.length && <WorkerButton job="failed.clear" label="Tout abandonner" />}</div>
          {w?.failed.length ? (
            <table className="tbl num">
              <thead><tr><th>Tâche en échec</th><th>Erreur</th><th className="r" aria-label="Action" /></tr></thead>
              <tbody>
                {w.failed.map((f) => (
                  <tr key={f.id}>
                    <td>{f.name}<div className="muted" style={{ fontSize: 12 }}>{when(f.at)}</div></td>
                    <td className="muted">{String((f.output as { message?: string } | null)?.message ?? '—').slice(0, 80)}</td>
                    <td className="r"><WorkerButton job={f.name as 'payments.recheck'} label="Relancer" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="muted" style={{ padding: '12px 16px', margin: 0, fontSize: 13 }}>Aucun travail en échec.</p>
          )}
        </div>
      </div>
      <div className="lgrid" style={{ marginTop: 16 }}>
        <div className="card">
          <div className="card-h"><h3>Fonctions activables</h3></div>
          <p className="muted" style={{ padding: '12px 16px', margin: 0, fontSize: 13 }}>Toutes les fonctions sont ouvertes à toutes les agences. L&apos;activation par pays ou par agence arrivera avec le code d&apos;affiliation et le multi-villes.</p>
        </div>
        <div className="card">
          <div className="card-h"><h3>Versions</h3></div>
          <table className="tbl kvt num">
            <tbody>
              <tr><td>Application en ligne</td><td>{appPkg.version}</td></tr>
              <tr><td>App livreur (dernière)</td><td>{driverPkg.version}</td></tr>
              <tr><td>Version minimale acceptée</td><td className="muted">pas de minimum</td></tr>
            </tbody>
          </table>
          <div style={{ display: 'flex', gap: 8, padding: '12px 16px', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-secondary btn-sm" disabled title="Mise à jour à distance de l'app livreur, à brancher avec la publication de l'APK"><HugeiconsIcon icon={Upload01Icon} className="ico" />Publier une mise à jour</button>
            <button type="button" className="btn btn-secondary btn-sm" disabled title="Aucune version précédente publiée">Revenir à la précédente</button>
          </div>
        </div>
      </div>
    </>
  );
}
