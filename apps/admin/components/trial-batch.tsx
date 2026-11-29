'use client';
import Link from 'next/link';
import { useState } from 'react';
import { OfferDays } from './agency-actions';

type Row = { id: string; name: string; city: string; plan: string; status: string; tone: string; trial: boolean; daysLeft: number | null; endsAt: string | null; end: string };

/** C-12 : choisir des agences et prolonger leur essai (ou offrir des jours) en lot, motif obligatoire. */
export function TrialBatch({ rows, canWrite }: { rows: Row[]; canWrite: boolean }) {
  const [picked, setPicked] = useState<string[]>([]);
  const chosen = rows.filter((r) => picked.includes(r.id));
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  return (
    <section className="card" style={{ overflowX: 'auto' }}>
      {canWrite && (
        <div className="card-h" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span className="muted" style={{ flex: 1, fontSize: 13 }}>{picked.length ? `${picked.length} agence(s) choisie(s)` : 'Cochez des agences pour prolonger leur essai ou leur offrir des jours.'}</span>
          <OfferDays label={chosen.every((r) => r.trial) ? "Prolonger l'essai" : 'Offrir des jours'} agencies={chosen.map((r) => ({ id: r.id, name: r.name, endsAt: r.endsAt }))} />
        </div>
      )}
      <table className="tbl num">
        <thead><tr>{canWrite && <th aria-label="Choisir" />}<th>Agence</th><th>Formule</th><th>Statut</th><th>Fin</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              {canWrite && <td><input type="checkbox" aria-label={`Choisir ${r.name}`} checked={picked.includes(r.id)} onChange={() => toggle(r.id)} /></td>}
              <td><Link href={`/agencies/${r.id}?tab=subscription`}><b>{r.name}</b></Link><span className="muted" style={{ display: 'block', fontSize: 12 }}>{r.city}</span></td>
              <td>{r.plan}</td>
              <td><span className={`st ${r.tone}`}>{r.status}{r.daysLeft !== null && r.daysLeft >= 0 && r.tone !== 'err' ? ` · ${r.daysLeft} j` : ''}</span></td>
              <td>{r.end}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
