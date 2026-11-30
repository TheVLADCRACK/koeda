'use client';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

/** Lien de navigation actif quand la page courante est dans sa section. */
export function NavLink({ href, icon, label, className = 'nav', exact, badge, gray }: { href: string; icon?: IconSvgElement; label: string; className?: string; exact?: boolean; badge?: number; gray?: boolean }) {
  const path = usePathname();
  const active = href === '/' || exact ? path === href : path === href || path.startsWith(`${href}/`);
  return (
    <Link className={className} href={href} aria-current={active ? 'page' : undefined} title={label} aria-label={label}>
      {icon && <HugeiconsIcon icon={icon} className="ico" />}
      <span className="lb">{label}</span>
      {badge ? <span className={`cnt num nav-cnt${gray ? '' : ' red'}`} aria-label={String(badge)}>{badge}</span> : null}
    </Link>
  );
}
