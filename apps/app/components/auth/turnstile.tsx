'use client';
import Script from 'next/script';
import { useEffect, useRef } from 'react';

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, o: { sitekey: string; callback: (token: string) => void; appearance: string }) => string;
      reset: (id: string) => void;
    };
  }
}

/**
 * Anti-robot invisible (Cloudflare Turnstile) : n'apparaît que si une interaction est nécessaire.
 * Le jeton, à usage unique, est envoyé dans l'en-tête x-captcha-response.
 */
export function useTurnstile(siteKey: string | null) {
  const token = useRef<string | null>(null);
  const widget = useRef<string | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!siteKey) return;
    const timer = setInterval(() => {
      if (!window.turnstile || !box.current || widget.current) return;
      widget.current = window.turnstile.render(box.current, {
        sitekey: siteKey,
        appearance: 'interaction-only',
        callback: (t) => (token.current = t),
      });
      clearInterval(timer);
    }, 200);
    return () => clearInterval(timer);
  }, [siteKey]);

  return {
    element: siteKey ? (
      <>
        <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" />
        <div ref={box} />
      </>
    ) : null,
    headers: (): Record<string, string> => (token.current ? { 'x-captcha-response': token.current } : {}),
    reset: () => {
      token.current = null;
      if (widget.current) window.turnstile?.reset(widget.current);
    },
  };
}
