'use client';
import { Search01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

/** Recherche (nom, propriétaire, e-mail, téléphone) et pays, dans l'adresse. */
export function AgencyFilters({ countries }: { countries: string[] }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get('q') ?? '');
  const go = (patch: Record<string, string>) => {
    const next = new URLSearchParams(sp);
    for (const [k, v] of Object.entries({ ...patch, page: '1' })) if (v) next.set(k, v); else next.delete(k);
    router.replace(`${path}?${next}`, { scroll: false });
  };
  useEffect(() => {
    if (q === (sp.get('q') ?? '')) return;
    const t = setTimeout(() => go({ q }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seule la frappe relance la recherche
  }, [q]);
  return (
    <div className="toolbar">
      <div className="input srch">
        <HugeiconsIcon icon={Search01Icon} className="ico" style={{ color: 'var(--text-muted)' }} />
        <input type="search" aria-label="Rechercher une agence" placeholder="Nom, propriétaire, e-mail, téléphone" value={q} maxLength={80} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="input" style={{ width: 'auto' }}>
        <select aria-label="Pays" value={sp.get('country') ?? ''} onChange={(e) => go({ country: e.target.value })}>
          <option value="">Pays : tous</option>
          {countries.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>
    </div>
  );
}
