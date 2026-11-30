import { requireAdmin } from '@/lib/guard';

/** Affiliation (CDC § 8.16) : prévue après le lancement, pas encore maquettée. */
export default async function Affiliation() {
  await requireAdmin();
  return (
    <>
      <div className="pgh">
        <div>
          <div className="crumb">Revenus</div>
          <h1>Affiliation</h1>
          <div className="sub">Prévue après le lancement</div>
        </div>
      </div>
      <div className="banner info">L&apos;espace affilié et ses commissions arrivent après le lancement, avec le site public. Le parrainage entre agences fonctionne déjà (Revenus › Parrainage).</div>
    </>
  );
}
