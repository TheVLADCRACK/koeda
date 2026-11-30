import type { Lang } from '@/lib/site';
import { en } from './en';
import { fr, type Dict } from './fr';

export const dict = (lang: Lang): Dict => (lang === 'en' ? en : fr);
export const isLang = (v: string): v is Lang => v === 'fr' || v === 'en';
/** Remplace {cle} dans un texte. */
export const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
export type { Dict };
