'use client';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

/** Lien de navigation actif quand la page courante est dans sa section. */
export function NavLink({ href, icon, label, className = 'nav', exact, count, red, later }: { href: string; icon?: IconSvgElement; label: string; className?: string; exact?: boolean; count?: number; red?: boolean; later?: string }) {
  const path = usePathname();
  const active = href === '/' || exact ? path === href : path === href || path.startsWith(`${href}/`);
  return (
    <Link className={later ? `${className} off` : className} href={href} aria-current={active ? 'page' : undefined}>
      {icon && <HugeiconsIcon icon={icon} className="ico" />}
      {label}
      {later ? <span className="cnt" style={{ marginLeft: 'auto' }}>{later}</span> : count ? <span className={`cnt num${red ? ' red' : ''}`} style={{ marginLeft: 'auto' }}>{count}</span> : null}
    </Link>
  );
}
