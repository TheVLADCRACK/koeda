'use client';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { useEffect, useRef, type ReactNode } from 'react';

/**
 * Boîte de dialogue native (<dialog>) : focus piégé, Échap pour fermer, fond assombri (DESIGN.md § 5.10).
 * Avec `icon` : confirmation destructive (maquette 19) — grande icône dans un halo doux, titre centré.
 */
export function Dialog({ open, onClose, title, icon, children, footer, className }: { open: boolean; onClose: () => void; title: string; icon?: IconSvgElement; children: ReactNode; footer: ReactNode; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className={`dlg${className ? ` ${className}` : ''}`} onClose={onClose} aria-labelledby="dlg-title">
      <div className={`hd${icon ? ' hd-icon' : ''}`}>
        {icon && (
          <span className="hd-ico" aria-hidden="true">
            <HugeiconsIcon icon={icon} className="ico" />
          </span>
        )}
        <h2 id="dlg-title">{title}</h2>
      </div>
      <div className="bd">{children}</div>
      <div className="ft">{footer}</div>
    </dialog>
  );
}
