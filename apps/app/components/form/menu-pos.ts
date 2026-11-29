'use client';
import { useCallback, useEffect, useState, type CSSProperties, type RefObject } from 'react';

/**
 * Position fixe d'un menu ⋯ : il sort de son conteneur (tableau qui défile) au lieu d'y être coupé.
 * `place()` se lance au clic qui ouvre le menu ; il s'ouvre vers le haut s'il manque de place en bas et se ferme au défilement.
 */
export function useMenuPosition(open: boolean, anchor: RefObject<HTMLElement | null>, onClose: () => void): [CSSProperties | undefined, () => void] {
  const [style, setStyle] = useState<CSSProperties>();
  const place = useCallback(() => {
    if (!anchor.current) return;
    const r = anchor.current.getBoundingClientRect();
    const up = window.innerHeight - r.bottom < 220 && r.top > 220;
    setStyle({ position: 'fixed', right: window.innerWidth - r.right, ...(up ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }), left: 'auto', zIndex: 45 });
  }, [anchor]);
  useEffect(() => {
    if (!open) return;
    const close = () => onClose();
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open, onClose]);
  return [open ? style : undefined, place];
}
