'use client';
import { CheckListIcon, Globe02Icon, Invoice01Icon, SecurityCheckIcon, Tag01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const ITEMS = [
  ['/settings', Tag01Icon, 'Tarifs'],
  ['/settings/references', Globe02Icon, 'Référentiels'],
  ['/settings/questionnaire', CheckListIcon, 'Questionnaire'],
  ['/settings/templates', Invoice01Icon, 'Modèles de documents'],
  ['/settings/admins', SecurityCheckIcon, 'Administrateurs'],
] as const;

/** Menu des réglages (C-24 à C-28). */
export function SettingsNav() {
  const path = usePathname();
  return (
    <nav className="setnav" aria-label="Réglages">
      {ITEMS.map(([href, icon, label]) => (
        <Link key={href} className="snav" href={href} title={label} aria-current={path === href ? 'page' : undefined}>
          <HugeiconsIcon icon={icon} className="ico" />
          <span className="lb">{label}</span>
        </Link>
      ))}
    </nav>
  );
}
