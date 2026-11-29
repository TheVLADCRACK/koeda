import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import type { ReactNode } from 'react';

/**
 * Bandeau pleine largeur à un seul geste (DESIGN.md § 5.12), jetons du système uniquement :
 * info = notifications désactivées (bleu doux) · neutral = hors ligne · warning = abonnement · danger = maintenance.
 * Titre en h3 (15/22), phrase en small (13/18), bouton principal (une seule action par zone).
 */
export function AlertBar({
  icon,
  title,
  text,
  tone = 'info',
  action,
  children,
}: {
  icon: IconSvgElement;
  title: string;
  text: string;
  tone?: 'info' | 'neutral' | 'warning' | 'danger';
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className={`alert-bar ${tone}`} role="status">
      <span className="alert-bar-ico" aria-hidden="true">
        <HugeiconsIcon icon={icon} className="ico" />
      </span>
      <div className="alert-bar-txt">
        <b>{title}</b>
        <span>{text}</span>
        {children}
      </div>
      {action}
    </div>
  );
}
