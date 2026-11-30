'use client';

import { useEffect } from 'react';

/** Signale une 404 réelle (journal de l'admin, avec bouton « créer une redirection »). */
export function NotFoundLog() {
  useEffect(() => {
    const body = JSON.stringify({ path: location.pathname.slice(0, 300), ref: document.referrer.slice(0, 300) });
    navigator.sendBeacon?.('/api/not-found', new Blob([body], { type: 'application/json' }));
  }, []);
  return null;
}
