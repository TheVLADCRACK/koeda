'use client';
import { ArrowLeft01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

/** Pages de la console qui ont des sous-pages ; `*` = un identifiant. */
const PARENTS = ['/agencies', '/alerts', '/billing', '/monitoring', '/settings', '/support'];

/** « Retour » des sous-pages de la console (fiche d'agence, message, contrôle, pilotage…) : ramène à la page parente. */
export function BackLink() {
  const parts = usePathname().split('/').filter(Boolean);
  let href: string | null = null;
  for (let n = parts.length - 1; n > 0 && !href; n--) {
    const c = `/${parts.slice(0, n).join('/')}`;
    if (PARENTS.some((p) => new RegExp(`^${p.replace('*', '[^/]+')}$`).test(c))) href = c;
  }
  if (!href) return null;
  return (
    <Link className="back-link" href={href}>
      <HugeiconsIcon icon={ArrowLeft01Icon} className="ico" />
      Retour
    </Link>
  );
}
