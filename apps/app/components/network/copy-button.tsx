'use client';
import { Copy01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';
import { CopyValue } from '../form/copy-value';

/** Bouton « Copier » avec l'animation de copie commune (DESIGN.md § 5.10 bis). */
export function CopyButton({ value }: { value: string }) {
  const t = useTranslations('partners');
  return (
    <CopyValue value={value} className="btn btn-secondary btn-sm">
      <HugeiconsIcon icon={Copy01Icon} className="ico" />
      {t('copy')}
    </CopyValue>
  );
}
