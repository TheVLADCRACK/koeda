import { HugeiconsIcon } from '@hugeicons/react';
import type { ComponentProps } from 'react';

type IconSvg = ComponentProps<typeof HugeiconsIcon>['icon'];

/** Icône Hugeicons (jeu gratuit, MIT), trait 1,5 px. Décorative par défaut. */
export function Icon({ icon, className = 'ico', label }: { icon: IconSvg; className?: string; label?: string }) {
  return <HugeiconsIcon icon={icon} className={className} strokeWidth={1.5} aria-hidden={label ? undefined : true} aria-label={label} />;
}
