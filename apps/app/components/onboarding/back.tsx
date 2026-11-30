'use client';
import { ArrowLeft01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';

/** « Retour » des étapes facultatives (A-09 à A-11) : rouvre l'étape facultative précédente. */
export function OnboardingBack({ href }: { href: string }) {
  const t = useTranslations('onboarding');
  return (
    <Link className="btn btn-secondary back" href={href}>
      <HugeiconsIcon icon={ArrowLeft01Icon} className="ico" />
      {t('back')}
    </Link>
  );
}
