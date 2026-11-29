'use client';
import { Cancel01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';

/** Ferme « Nouvelle commande » (pas une page à part dans la maquette) et revient au pipeline ou au tableau de bord, selon l'origine. */
export function CloseNewOrder() {
  const t = useTranslations('orders');
  const router = useRouter();
  return (
    <button type="button" className="pgh-close" aria-label={t('close')} onClick={() => router.back()}>
      <HugeiconsIcon icon={Cancel01Icon} className="ico" />
    </button>
  );
}
