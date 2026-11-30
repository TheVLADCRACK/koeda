import { Search01Icon } from '@hugeicons/core-free-icons';
import { schema } from '@koeda/db';
import { and, desc, eq, gte, ilike, or } from 'drizzle-orm';
import Link from 'next/link';
import { ChipSelect, SearchField } from '@/components/chip-select';
import { CsvExport } from '@/components/csv-export';
import { AutoRefresh } from '@/components/support-actions';
import { getDb } from '@/lib/db';
import { requireAdmin } from '@/lib/guard';

const LV = { info: ['i', 'INFO '], warn: ['w', 'WARN '], error: ['e', 'ERROR'] } as const;
const DAY = 86_400_000;
const since = () => new Date(Date.now() - 30 * DAY);
const hms = (d: Date) => new Intl.DateTimeFormat('fr', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Africa/Douala' }).format(d);

/** C-35 : journaux de l'application (écritures, lenteurs, erreurs de l'API ; tâches du worker), 30 jours, sans donnée personnelle. */
export default async function Logs({ searchParams }: { searchParams: Promise<{ q?: string; level?: string; service?: string; live?: string }> }) {
  await requireAdmin('super');
  const sp = await searchParams;
  const l = schema.appLogs;
  const q = sp.q?.trim().slice(0, 80);
  const rows = await getDb()
    .db.select()
    .from(l)
    .where(
      and(
        gte(l.at, since()),
        sp.level && sp.level in LV ? eq(l.level, sp.level as keyof typeof LV) : undefined,
        sp.service ? eq(l.service, sp.service) : undefined,
        q ? or(ilike(l.message, `%${q.replace(/[%_\\]/g, '')}%`), eq(l.requestId, q)) : undefined,
      ),
    )
    .orderBy(desc(l.at))
    .limit(300);
  const live = sp.live === '1';
  const params = new URLSearchParams(Object.entries(sp).filter(([k, v]) => k !== 'live' && v) as [string, string][]);
  if (!live) params.set('live', '1');
  return (
    <>
      {live && <AutoRefresh seconds={5} />}
      <div className="pgh">
        <div>
          <div className="crumb"><Link className="link" href="/monitoring">Plateforme</Link></div>
          <h1>Journaux</h1>
          <div className="sub">Conservés 30 jours · aucun secret ni donnée personnelle</div>
        </div>
        <div className="acts">
          <CsvExport what="logs" file="koeda-journaux" rows={rows.map((r) => ({ Date: r.at.toISOString(), Niveau: r.level, Service: r.service, Requête: r.requestId ?? '', Message: r.message }))} />
        </div>
      </div>
      <div className="toolbar">
        <SearchField placeholder="Texte ou identifiant de requête (req_…)" icon={Search01Icon} />
        <ChipSelect param="level" label="Niveau" options={[{ value: 'info', label: 'Info' }, { value: 'warn', label: 'Avertissement' }, { value: 'error', label: 'Erreur' }]} />
        <ChipSelect param="service" label="Service" options={[{ value: 'api', label: 'API' }, { value: 'worker', label: 'Worker' }]} />
        <Link className={`chip${live ? ' on3' : ''}`} href={`/monitoring/logs?${params}`} aria-pressed={live}><i className="live" />En direct</Link>
      </div>
      <div className="card">
        {rows.length ? (
          <pre className="logs">
            {[...rows].reverse().map((r) => (
              <span key={r.id}>
                <span className={`lv ${LV[r.level][0]}`}>{LV[r.level][1]}</span> {hms(r.at)} {r.service.padEnd(7)} {r.requestId ? `${r.requestId} ` : ''}{r.message}
                {'\n'}
              </span>
            ))}
          </pre>
        ) : (
          <p className="muted" style={{ padding: '12px 16px', margin: 0 }}>Aucune ligne pour ces filtres sur 30 jours.</p>
        )}
      </div>
    </>
  );
}
