'use client';

import { useState, useTransition } from 'react';
import { reorderCategories } from '@/app/blog/admin/actions/manage';

type Item = { id: string; name: string; n: number; slug: string };

/** Ordre des catégories : glisser-déposer natif, et boutons monter/descendre (clavier, mobile). */
export function CategoryOrder({ items: init }: { items: Item[] }) {
  const [items, setItems] = useState(init);
  const [drag, setDrag] = useState<number | null>(null);
  const [pending, start] = useTransition();
  const commit = (next: Item[]) => {
    setItems(next);
    start(() => reorderCategories(next.map((i) => i.id)));
  };
  const move = (from: number, to: number) => {
    if (to < 0 || to >= items.length) return;
    const next = items.slice();
    const [x] = next.splice(from, 1);
    next.splice(to, 0, x!);
    commit(next);
  };
  if (!items.length) return <p className="muted">Aucune catégorie pour le moment.</p>;
  return (
    <div className="panel">
      <div className="panel-h">Ordre d’affichage {pending && <span className="muted">Enregistrement…</span>}</div>
      <ol style={{ listStyle: 'none', margin: 0, padding: 8 }}>
        {items.map((c, i) => (
          <li key={c.id} draggable onDragStart={() => setDrag(i)} onDragOver={(e) => e.preventDefault()} onDrop={() => drag !== null && (move(drag, i), setDrag(null))}
            style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', borderRadius: 10, background: drag === i ? 'var(--accent-soft)' : undefined, cursor: 'grab' }}>
            <span aria-hidden="true" className="muted">⋮⋮</span>
            <span style={{ flex: 1 }}>{c.name} <span className="muted">· {c.n}</span></span>
            <button type="button" className="btn btn-secondary btn-xs" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label={`Monter ${c.name}`}>↑</button>
            <button type="button" className="btn btn-secondary btn-xs" onClick={() => move(i, i + 1)} disabled={i === items.length - 1} aria-label={`Descendre ${c.name}`}>↓</button>
          </li>
        ))}
      </ol>
    </div>
  );
}
