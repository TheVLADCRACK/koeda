'use client';

import { useEffect, useRef, useState } from 'react';

/** Étapes liées au défilement : l'étape au centre de l'écran s'allume, la ligne de progression avance (transform). */
export function Steps({ items }: { items: { title: string; body: string }[] }) {
  const ref = useRef<HTMLOListElement>(null);
  const [cur, setCur] = useState(0);
  useEffect(() => {
    const els = ref.current?.querySelectorAll('li');
    if (!els) return;
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => e.isIntersecting && setCur(Number((e.target as HTMLElement).dataset.i))),
      { rootMargin: '-45% 0px -45% 0px' },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return (
    <ol ref={ref} className="steps" style={{ '--p': (cur + 1) / items.length } as React.CSSProperties}>
      <span className="steps-line" aria-hidden="true"><i /></span>
      {items.map((s, i) => (
        <li key={s.title} data-i={i} className={i <= cur ? 'on' : ''}>
          <span className="steps-n num">{i + 1}</span>
          <div>
            <h3 className="h-card">{s.title}</h3>
            <p>{s.body}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
