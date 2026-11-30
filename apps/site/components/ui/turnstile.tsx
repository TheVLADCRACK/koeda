'use client';

import { useEffect, useEffectEvent, useRef } from 'react';
import { TURNSTILE_SITE_KEY } from '@/lib/site';

declare global {
  interface Window {
    turnstile?: { render: (el: HTMLElement, o: Record<string, unknown>) => string; reset: (id?: string) => void; remove: (id: string) => void };
  }
}

/** Widget Cloudflare Turnstile (chargé seulement sur les formulaires qui en ont besoin). */
export function Turnstile({ onToken, resetKey = 0 }: { onToken: (t: string) => void; resetKey?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useRef<string>(undefined);
  const emit = useEffectEvent((t: string) => onToken(t));
  useEffect(() => {
    let cancelled = false;
    const mount = () => {
      if (cancelled || !ref.current || !window.turnstile || id.current) return;
      id.current = window.turnstile.render(ref.current, { sitekey: TURNSTILE_SITE_KEY, callback: (t: string) => emit(t), 'expired-callback': () => emit(''), appearance: 'interaction-only' });
    };
    if (window.turnstile) mount();
    else if (!document.querySelector('script[data-turnstile]')) {
      const s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.async = true;
      s.dataset.turnstile = '1';
      s.onload = mount;
      document.head.appendChild(s);
    } else document.querySelector('script[data-turnstile]')!.addEventListener('load', mount);
    return () => {
      cancelled = true;
      if (id.current) window.turnstile?.remove(id.current);
      id.current = undefined;
    };
  }, []);
  useEffect(() => {
    if (resetKey && id.current) window.turnstile?.reset(id.current);
  }, [resetKey]);
  return <div ref={ref} className="ts" />;
}
