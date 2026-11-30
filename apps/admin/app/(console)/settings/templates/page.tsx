import { CreditCardIcon, Invoice01Icon, Invoice03Icon, MoneySend01Icon, PackageReceiveIcon, ViewIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import Link from 'next/link';
import { requireAdmin } from '@/lib/guard';

const DOCS = [
  { key: 'statement', icon: Invoice01Icon, name: 'Relevé du soir', who: 'partenaire' },
  { key: 'handover', icon: Invoice03Icon, name: 'Reçu de versement (livreur)', who: 'livreur' },
  { key: 'payout', icon: MoneySend01Icon, name: 'Reçu de reversement', who: 'partenaire' },
  { key: 'receipt', icon: PackageReceiveIcon, name: 'Bon de réception de stock', who: 'partenaire' },
  { key: 'invoice', icon: CreditCardIcon, name: "Facture d'abonnement", who: 'agence' },
] as const;
// Données d'exemple de l'aperçu (jamais des données réelles d'une agence).
const SAMPLE: Record<string, { title: string; rows: [string, string][]; total: [string, string] }> = {
  statement: { title: 'Relevé du jeudi 20 novembre', rows: [['Powerbank × 1', '13 900'], ['Écouteurs × 2', '12 900'], ['Frais', '− 3 000']], total: ['À reverser', '23 800 F'] },
  handover: { title: 'Reçu de versement n° 42', rows: [['Encaissé ce jour', '148 400'], ['Déjà remis', '100 000']], total: ['Versé', '48 400 F'] },
  payout: { title: 'Reçu de reversement n° 17', rows: [['Relevé du 20 novembre', '23 800'], ['Orange Money', '6 99 •• •• 30']], total: ['Reversé', '23 800 F'] },
  receipt: { title: 'Bon de réception n° 8', rows: [['Powerbank 10 000 mAh', '× 20'], ['Écouteurs', '× 35']], total: ['Articles reçus', '55'] },
  invoice: { title: 'Facture KOE-2026-0042', rows: [['Pro · 1 mois', '19 900'], ['TVA', 'non applicable']], total: ['Total payé', '19 900 F'] },
};

/** C-27 : modèles de documents livrés avec l'application (fr/en), aperçu sur des données d'exemple ; signés « Généré avec Koeda ». */
export default async function Templates({ searchParams }: { searchParams: Promise<{ doc?: string }> }) {
  const { doc } = await searchParams;
  await requireAdmin();
  const cur = DOCS.find((d) => d.key === doc) ?? DOCS[0];
  const s = SAMPLE[cur.key]!;
  const site = process.env.PUBLIC_SITE_URL || undefined;
  return (
    <div className="lgrid">
      <div className="card">
        <div className="card-h"><h3>Modèles</h3></div>
        {DOCS.map((d) => (
          <div key={d.key} className="dmod" style={d.key === cur.key ? { background: 'var(--bg-subtle)' } : undefined}>
            <span className="fi"><HugeiconsIcon icon={d.icon} className="ico" style={{ width: 15, height: 15 }} /></span>
            <div className="grow"><b>{d.name}</b><div className="muted">fr · en · pour le {d.who}</div></div>
            <Link className="btn btn-secondary btn-sm" href={`/settings/templates?doc=${d.key}`}><HugeiconsIcon icon={ViewIcon} className="ico" />Aperçu</Link>
          </div>
        ))}
      </div>
      <div className="card">
        <div className="card-h"><h3>Aperçu · {cur.name.toLowerCase()}</h3><span className="cap" style={{ margin: 0 }}>données d&apos;exemple</span></div>
        <div style={{ padding: '14px 16px' }}>
          <div className="mdoc">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><span className="ag-logo" style={{ width: 28, height: 28, fontSize: 9 }}>MTJ</span><span className="muted" style={{ fontSize: 11 }}>{s.title}</span></div>
            <b style={{ display: 'block', margin: '10px 0 2px' }}>Kanga Shop</b>
            <div className="muted" style={{ fontSize: 11 }}>MTJ Livraison · Douala</div>
            <table className="tbl num">
              <tbody>
                {s.rows.map(([a, b]) => <tr key={a}><td>{a}</td><td className="r">{b}</td></tr>)}
                <tr><td><b>{s.total[0]}</b></td><td className="r"><b>{s.total[1]}</b></td></tr>
              </tbody>
            </table>
            <div className="mfoot">Généré avec {site ? <a className="link" href={site} target="_blank" rel="noopener noreferrer">Koeda</a> : 'Koeda'}</div>
          </div>
          <p className="muted" style={{ fontSize: 12, margin: '10px 0 0' }}>Les modèles sont livrés avec l&apos;application ; les agences ne les modifient pas en V1. Chaque document propose Partager sur WhatsApp, Télécharger le PDF et Imprimer.</p>
        </div>
      </div>
    </div>
  );
}
