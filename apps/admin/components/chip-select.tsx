'use client';
import { ArrowDown01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

/** Puce-filtre de la maquette (« Pays : tous ⌄ ») : choix gardé dans l'adresse ; « on3 » quand un filtre est posé. */
export function ChipSelect({ param, label, options, icon }: { param: string; label: string; options: { value: string; label: string }[]; icon?: IconSvgElement }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const click = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', click);
    return () => document.removeEventListener('mousedown', click);
  }, [open]);
  const cur = sp.get(param) ?? '';
  const picked = options.find((o) => o.value === cur);
  const go = (v: string) => {
    const next = new URLSearchParams(sp);
    if (v) next.set(param, v);
    else next.delete(param);
    next.delete('page');
    setOpen(false);
    router.replace(`${path}?${next}`, { scroll: false });
  };
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button type="button" className={`chip${picked ? ' on3' : ''}`} aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(!open)}>
        {icon && <HugeiconsIcon icon={icon} className="ico" />}
        {picked ? `${label} : ${picked.label}` : label}
        {!icon && <HugeiconsIcon icon={ArrowDown01Icon} className="ico" />}
      </button>
      {open && (
        <div className="pop" role="listbox" style={{ left: 0, top: 38, width: 240, zIndex: 30, maxHeight: 320, overflowY: 'auto' }}>
          <button type="button" role="option" aria-selected={!picked} className={`it${!picked ? ' hl' : ''}`} onClick={() => go('')}>Tous</button>
          {options.map((o) => (
            <button key={o.value} type="button" role="option" aria-selected={o.value === cur} className={`it${o.value === cur ? ' hl' : ''}`} onClick={() => go(o.value)}>{o.label}</button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Champ de recherche de la barre d'outils, appliqué après 300 ms de pause. */
export function SearchField({ placeholder, icon }: { placeholder: string; icon: IconSvgElement }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get('q') ?? '');
  useEffect(() => {
    if (q === (sp.get('q') ?? '')) return;
    const t = setTimeout(() => {
      const next = new URLSearchParams(sp);
      if (q) next.set('q', q);
      else next.delete('q');
      next.delete('page');
      router.replace(`${path}?${next}`, { scroll: false });
    }, 300);
    return () => clearTimeout(t);
  }, [q, sp, path, router]);
  return (
    <div className="input" style={{ flex: 1, minWidth: 200 }}>
      <HugeiconsIcon icon={icon} className="ico" style={{ color: 'var(--text-muted)' }} />
      <input type="search" aria-label={placeholder} placeholder={placeholder} value={q} maxLength={80} onChange={(e) => setQ(e.target.value)} />
    </div>
  );
}
