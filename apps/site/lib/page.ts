import { dict, isLang } from '@/content';
import type { Lang } from './site';

/** Langue et textes d'une page à partir des paramètres de route. */
export async function pageCtx(params: Promise<{ lang: string }>) {
  const { lang } = await params;
  const l: Lang = isLang(lang) ? lang : 'fr';
  return { lang: l, t: dict(l) };
}
