'use client';

import { usePathname } from 'next/navigation';
import Lenis from 'lenis';
import { useEffect } from 'react';

// Script unique du site (léger) : apparitions au défilement, pause des animations hors écran, barre collante,
// mesure d'audience sans cookie, décoration des liens d'inscription, défilement fluide (Lenis).

type Attr = { kv: string; utm: Record<string, string>; ref: string; landing: string };
const KEY = 'koeda_visit';

/** kv + UTM de la première page de la session, en sessionStorage uniquement (attribution des inscriptions). */
function visit(): Attr {
  try {
    const saved = sessionStorage.getItem(KEY);
    if (saved) return JSON.parse(saved) as Attr;
  } catch (e) {
    console.warn('[visite] stockage de session indisponible', e);
  }
  const p = new URLSearchParams(location.search);
  const utm: Record<string, string> = {};
  for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']) {
    const v = p.get(k);
    if (v) utm[k] = v.slice(0, 120);
  }
  const a: Attr = { kv: crypto.randomUUID().replace(/-/g, ''), utm, ref: document.referrer.slice(0, 300), landing: location.pathname };
  try {
    sessionStorage.setItem(KEY, JSON.stringify(a));
  } catch (e) {
    console.warn('[visite] stockage de session indisponible', e);
  }
  return a;
}

function send(body: Record<string, unknown>) {
  const data = JSON.stringify(body);
  if (!navigator.sendBeacon?.('/api/collect', new Blob([data], { type: 'application/json' }))) {
    fetch('/api/collect', { method: 'POST', body: data, keepalive: true, headers: { 'content-type': 'application/json' } }).catch((e) =>
      console.warn('[mesure] envoi impossible', e),
    );
  }
}

declare global {
  interface Window {
    koedaTrack?: (name: string, placement?: string) => string;
    koedaPixels?: { track: (name: string, eventId: string) => void };
  }
}

// Identifiant d'article lu dans la page (attribut data-post du corps de l'article), pour les statistiques par article.
const postIdOf = () => document.querySelector<HTMLElement>('[data-post]')?.dataset.post;

export function Boot() {
  const path = usePathname();

  // Mesure de la page vue, durée et profondeur de lecture à la sortie.
  useEffect(() => {
    const a = visit();
    const start = performance.now();
    let depth = 0;
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      depth = Math.max(depth, max > 0 ? Math.round((scrollY / max) * 100) : 100);
    };
    send({ t: 'pv', path: location.pathname, ref: document.referrer.slice(0, 300), kv: a.kv, utm: a.utm, postId: postIdOf() });
    addEventListener('scroll', onScroll, { passive: true });
    let sent = false;
    const leave = () => {
      if (sent || document.visibilityState !== 'hidden') return;
      sent = true;
      send({ t: 'leave', path: location.pathname, kv: a.kv, ms: Math.round(performance.now() - start), depth });
    };
    document.addEventListener('visibilitychange', leave);
    return () => {
      leave();
      removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', leave);
    };
  }, [path]);

  // Apparitions, pause hors écran, barre collante, liens, statut de l'app : une seule fois.
  useEffect(() => {
    const a = visit();
    const reveal = new IntersectionObserver(
      (es) => es.forEach((e) => e.isIntersecting && (e.target.classList.add('in'), reveal.unobserve(e.target))),
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
    );
    const pause = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('paused', !e.isIntersecting)), { rootMargin: '120px' });
    const scan = () => {
      // Toutes les pages : chaque bloc des sections (hors première, qui porte le titre principal) apparaît avec un flou.
      document.querySelectorAll('#contenu > section:not(:first-child) > .wrap > :not(.rv):not(.rv-scale):not(.in)').forEach((el) => el.classList.add('rv'));
      document.querySelectorAll('.rv:not(.in),.rv-scale:not(.in)').forEach((el) => reveal.observe(el));
      document.querySelectorAll('[data-anim]').forEach((el) => pause.observe(el));
    };
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });

    // Barre « Créer mon compte » en bas sur mobile : visible après le héros, cachée au-dessus du pied de page.
    const sticky = document.querySelector<HTMLElement>('[data-sticky]');
    const footer = document.querySelector('.ftr');
    let footerVisible = false;
    const fo = new IntersectionObserver((es) => {
      footerVisible = es[0]?.isIntersecting ?? false;
      onScroll();
    });
    if (footer) fo.observe(footer);
    // En-tête : transparent tout en haut, pilule translucide épinglée dès qu'on défile.
    const hdr = document.querySelector('[data-hdr]');
    const onScroll = () => {
      const y = scrollY;
      sticky?.classList.toggle('on', y > 520 && !footerVisible);
      hdr?.classList.toggle('scrolled', y > 8);
      // Défilement rapide (ancre, molette lancée) : un bloc peut passer sans déclencher l'observateur ; on l'affiche quand même.
      document.querySelectorAll('.rv:not(.in),.rv-scale:not(.in)').forEach((el) => el.getBoundingClientRect().top < innerHeight * 0.92 && el.classList.add('in'));
    };
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    // L'app répond-elle ? Sinon, les boutons d'inscription mènent à /maintenance (jamais à une page d'erreur).
    let appDown = false;
    const idle = (cb: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(cb, { timeout: 3000 }) : setTimeout(cb, 1500));
    idle(() =>
      fetch('/api/app-status')
        .then((r) => r.json())
        .then((s: { up: boolean }) => (appDown = !s.up))
        .catch((e) => console.warn('[statut] indisponible', e)),
    );

    window.koedaTrack = (name, placement) => {
      const eventId = crypto.randomUUID();
      send({ t: 'ev', name, placement, path: location.pathname, kv: a.kv, utm: a.utm, eventId, postId: postIdOf() });
      window.koedaPixels?.track(name, eventId);
      return eventId;
    };

    const onClick = (ev: MouseEvent) => {
      const el = (ev.target as HTMLElement).closest<HTMLElement>('a,[data-track]');
      if (!el) return;
      const details = el.closest('details[data-mnav]') as HTMLDetailsElement | null;
      if (details && el.tagName === 'A') details.open = false;
      const placement = el.dataset.signup;
      if (placement && el instanceof HTMLAnchorElement) {
        if (appDown) {
          ev.preventDefault();
          location.assign(new URL('/maintenance', location.origin));
          return;
        }
        const u = new URL(el.href);
        u.searchParams.set('kv', a.kv);
        u.searchParams.set('from', placement);
        for (const [k, v] of Object.entries(a.utm)) u.searchParams.set(k, v);
        el.href = u.toString();
        window.koedaTrack?.('signup_click', placement);
        return;
      }
      if (el.dataset.track) window.koedaTrack?.(el.dataset.track, el.dataset.placement);
    };
    document.addEventListener('click', onClick);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') document.querySelectorAll<HTMLDetailsElement>('details[data-mnav][open]').forEach((d) => (d.open = false));
    };
    document.addEventListener('keydown', onKey);

    // Défilement fluide, sauf si l'utilisateur a demandé moins d'animations.
    const lenis = matchMedia('(prefers-reduced-motion: reduce)').matches ? null : new Lenis({ autoRaf: true, anchors: { offset: -80 } });

    return () => {
      lenis?.destroy();
      reveal.disconnect();
      pause.disconnect();
      mo.disconnect();
      fo.disconnect();
      removeEventListener('scroll', onScroll);
      document.removeEventListener('click', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  return null;
}
