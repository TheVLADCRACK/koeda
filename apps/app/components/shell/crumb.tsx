'use client';
import { useTranslations } from 'next-intl';

/** Fil d'ariane des maquettes (« Argent / Relevés ») : clés du dictionnaire `network`. */
export function Crumb({ path }: { path: string[] }) {
  const t = useTranslations('network');
  return <div className="crumb">{path.map((k) => t(k as never)).join(' / ')}</div>;
}
