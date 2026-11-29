import { cookies, headers } from 'next/headers';
import { getRequestConfig } from 'next-intl/server';
import en from '@koeda/i18n/messages/en.json';
import fr from '@koeda/i18n/messages/fr.json';

export const LOCALE_COOKIE = 'NEXT_LOCALE';
export type Locale = 'fr' | 'en';

// Choix de l'utilisateur (cookie), sinon langue du navigateur, sinon français (CDC § 6.1).
export async function resolveLocale(): Promise<Locale> {
  const chosen = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (chosen === 'fr' || chosen === 'en') return chosen;
  const accept = (await headers()).get('accept-language') ?? '';
  return /^en\b/i.test(accept.trim()) ? 'en' : 'fr';
}

export default getRequestConfig(async () => {
  const locale = await resolveLocale();
  // Fuseau UTC tant que l'agence n'est pas connue ; celui de l'agence au lot 1b.
  return { locale, messages: locale === 'en' ? en : fr, timeZone: 'UTC' };
});
