'use client';
import { ArrowLeft01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

/** Pages qui ont des sous-pages (hiérarchie du back-office et de l'espace partenaire) ; `*` = un identifiant. */
const PARENTS = ['/cash', '/orders', '/partners', '/partners/*', '/settings', '/stock', '/team', '/p', '/p/money'];

/** Page parente la plus proche : on remonte l'adresse jusqu'à une page qui existe. */
export function parentOf(path: string, parents = PARENTS) {
  const parts = path.split('/').filter(Boolean);
  for (let n = parts.length - 1; n > 0; n--) {
    const candidate = `/${parts.slice(0, n).join('/')}`;
    if (parents.some((p) => new RegExp(`^${p.replace('*', '[^/]+')}$`).test(candidate))) return candidate;
  }
  return null;
}

/** « Retour » des sous-pages (caisse d'un livreur, fiche, formulaires…) : ramène à la page parente, au-dessus du titre. */
export function BackLink() {
  const t = useTranslations('common');
  const path = usePathname();
  const href = parentOf(path);
  if (!href || /^\/p\/orders\/[0-9a-f-]{36}$/.test(path)) return null; // le détail d'une commande partenaire est un tiroir avec sa fermeture
  return (
    <Link className="back-link" href={href}>
      <HugeiconsIcon icon={ArrowLeft01Icon} className="ico" />
      {t('back')}
    </Link>
  );
}
