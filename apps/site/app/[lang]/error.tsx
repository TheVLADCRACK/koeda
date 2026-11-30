'use client';

import Link from 'next/link';
import { useEffect } from 'react';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => console.error('[page] erreur', error.digest ?? error.message), [error]);
  return (
    <section className="sec status-page">
      <div className="wrap center" style={{ maxWidth: 600 }}>
        <p className="nf-code num" aria-hidden="true">500</p>
        <h1 className="h-sec">Un problème est survenu</h1>
        <p className="lead center">La page n’a pas pu s’afficher. Réessayez dans un instant.</p>
        <div className="hero-cta" style={{ justifyContent: 'center' }}>
          <button type="button" className="btn btn-primary" onClick={reset}>Réessayer</button>
          <Link className="btn btn-secondary" href="/">Accueil</Link>
          <Link className="btn btn-secondary" href="/aide">Aide</Link>
        </div>
      </div>
    </section>
  );
}
