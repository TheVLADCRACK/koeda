'use client';

import { useEffect, useRef, useState } from 'react';
import { Demo, type DemoName } from '../demos/demo';

type Tab = { id: string; label: string; title: string; body: string };

/** Visite guidée : onglets accessibles (flèches du clavier), une démo réelle par onglet.
 * Les onglets défilent seuls tant que la section est visible ; dès que le visiteur choisit un onglet, la rotation s'arrête. */
export function Tour({ tabs, lang }: { tabs: Tab[]; lang: 'fr' | 'en' }) {
  const [cur, setCur] = useState(0);
  const [auto, setAuto] = useState(true);
  const box = useRef<HTMLDivElement>(null);
  const tab = tabs[cur]!;
  useEffect(() => {
    if (!auto || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let seen = false;
    const io = new IntersectionObserver(([e]) => (seen = !!e?.isIntersecting), { threshold: 0.4 });
    if (box.current) io.observe(box.current);
    const id = setInterval(() => seen && setCur((c) => (c + 1) % tabs.length), 6000);
    return () => (clearInterval(id), io.disconnect());
  }, [auto, tabs.length]);
  const pick = (i: number) => (setAuto(false), setCur(i));
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const n = (cur + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length;
    pick(n);
    document.getElementById(`tour-tab-${tabs[n]!.id}`)?.focus();
  };
  return (
    <div className="tour" ref={box}>
      <div className="tour-tabs" role="tablist" aria-label="Koeda" onKeyDown={onKey}>
        {tabs.map((t, i) => (
          <button key={t.id} id={`tour-tab-${t.id}`} type="button" role="tab" aria-selected={i === cur} aria-controls="tour-panel" tabIndex={i === cur ? 0 : -1} className="tour-tab" onClick={() => pick(i)}>
            {auto && i === cur && <span className="tour-bar" key={cur} aria-hidden="true" />}
            {t.label}
          </button>
        ))}
      </div>
      <div id="tour-panel" role="tabpanel" aria-labelledby={`tour-tab-${tab.id}`} className="tour-panel">
        <div className="tour-copy" key={tab.id}>
          <h3 className="h-card">{tab.title}</h3>
          <p>{tab.body}</p>
        </div>
        <div className="tour-demo" key={`d-${tab.id}`}>
          <Demo name={tab.id as DemoName} lang={lang} />
        </div>
      </div>
    </div>
  );
}
