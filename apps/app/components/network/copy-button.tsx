'use client';
import { Copy01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

export function CopyButton({ value }: { value: string }) {
  const t = useTranslations('partners');
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-secondary btn-sm"
      onClick={() => navigator.clipboard.writeText(value).then(() => setDone(true), () => setDone(false))}
    >
      <HugeiconsIcon icon={Copy01Icon} className="ico" />
      {done ? t('copied') : t('copy')}
    </button>
  );
}
