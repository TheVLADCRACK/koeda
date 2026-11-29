'use client';
import { useRouter } from 'next/navigation';
import type { Operator, Partner } from '@/lib/network-data';
import { PartnerForm } from './partner-form';

/** Ajout ou modification d'un partenaire : renvoie à sa fiche une fois enregistré. */
export function PartnerEditor({ country, operators, partner }: { country: string; operators: Operator[]; partner?: Partner }) {
  const router = useRouter();
  return (
    <PartnerForm
      country={country}
      operators={operators}
      partner={partner}
      onSaved={(id) => {
        router.push(`/partners/${id}`);
        router.refresh();
      }}
      onCancel={() => router.back()}
    />
  );
}
