import type { ReactNode } from 'react';
import { APP_URL, type Lang } from '@/lib/site';

/**
 * Lien « Créer mon compte ». Rendu côté serveur avec l'adresse de base ; au clic, le script du site ajoute
 * l'identifiant de visite (kv), les UTM d'origine et l'emplacement, et bascule vers /maintenance si l'app ne répond pas.
 */
export function SignupLink({
  lang, placement, plan, className, children,
}: { lang: Lang; placement: string; plan?: string; className?: string; children: ReactNode }) {
  const q = new URLSearchParams({ lang });
  if (plan) q.set('plan', plan);
  return (
    <a href={`${APP_URL}/signup?${q}`} className={className} data-signup={placement} data-plan={plan}>
      {children}
    </a>
  );
}
