import { redirect } from 'next/navigation';

/** Retour de la page de paiement (KPay ou SasPay) : affichage seulement, le statut est relu chez le prestataire depuis la page Abonnement. */
export default async function PaymentReturn({ searchParams }: { searchParams: Promise<{ payment?: string }> }) {
  const { payment } = await searchParams;
  redirect(payment && /^[0-9a-f-]{36}$/i.test(payment) ? `/settings/billing?payment=${payment}` : '/settings/billing');
}
