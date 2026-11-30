'use client';
import { downloadPdf } from '@koeda/ui/pdf';

type Snapshot = { agency: { name: string; city: string }; plan: string; months: number; amount: number; currency: string; method: string; reference: string; paidAt: string; until: string };
const PLAN: Record<string, string> = { essentiel: 'Essentiel', pro: 'Pro', business: 'Business' };
const METHOD: Record<string, string> = { orange: 'Orange Money', mtn: 'MTN Mobile Money', card: 'Carte bancaire', checkout: 'Mobile Money ou carte' };
const date = (iso: string) => new Intl.DateTimeFormat('fr', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso));
const money = (n: number, c: string) => `${new Intl.NumberFormat('fr').format(n)} ${c === 'XAF' || c === 'XOF' ? 'F CFA' : c}`;

/** Facture d'une agence (C-08, onglet Paiements) : même document que dans le back-office, produit dans le navigateur. */
export function InvoicePdf({ number, snapshot, siteUrl }: { number: string; snapshot: Snapshot; siteUrl: string | null }) {
  const v = snapshot;
  return (
    <button
      type="button"
      className="link"
      style={{ background: 'none', border: 0, padding: 0, font: 'inherit', cursor: 'pointer' }}
      onClick={() =>
        void downloadPdf({
          fileName: `facture-${number}.pdf`,
          title: 'FACTURE',
          subtitle: `Facture n° ${number} · ${date(v.paidAt)}`,
          agency: 'Koeda',
          lines: [`Facturé à ${v.agency.name}, ${v.agency.city}`, `Abonnement payé jusqu'au ${date(v.until)}`, `Moyen de paiement : ${METHOD[v.method] ?? v.method} · Référence : ${v.reference}`],
          table: { head: ['Abonnement', 'Montant'], body: [[`Koeda ${PLAN[v.plan] ?? v.plan} · ${v.months} mois`, money(v.amount, v.currency)]], right: [1] },
          totals: [{ label: 'Total payé', value: money(v.amount, v.currency), strong: true }],
          signature: { before: 'Généré avec', word: 'Koeda', url: siteUrl },
          date: new Date(v.paidAt),
          id: number,
        })
      }
    >
      PDF
    </button>
  );
}
