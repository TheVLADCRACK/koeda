// Valeurs publiques (NEXT_PUBLIC_*), lisibles côté navigateur. Jamais de secret ici.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://koeda.nerix.site').replace(/\/$/, '');
export const APP_URL = (process.env.NEXT_PUBLIC_APP_URL ?? 'https://app.koeda.nerix.site').replace(/\/$/, '');
export const WHATSAPP_NUMBER = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? '').replace(/\D/g, '');
export const WHATSAPP_MESSAGE = process.env.NEXT_PUBLIC_WHATSAPP_MESSAGE ?? 'Bonjour, je souhaite une démonstration de Koeda.';
export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? '';

/** Réseaux sociaux : [À COMPLÉTER] par le porteur ; un réseau sans adresse n'est pas affiché. */
export const SOCIALS: { name: string; url: string }[] = [
  { name: 'Facebook', url: process.env.NEXT_PUBLIC_SOCIAL_FACEBOOK ?? '' },
  { name: 'LinkedIn', url: process.env.NEXT_PUBLIC_SOCIAL_LINKEDIN ?? '' },
  { name: 'TikTok', url: process.env.NEXT_PUBLIC_SOCIAL_TIKTOK ?? '' },
  { name: 'Instagram', url: process.env.NEXT_PUBLIC_SOCIAL_INSTAGRAM ?? '' },
].filter((s) => s.url);

export const waLink = (text = WHATSAPP_MESSAGE) =>
  WHATSAPP_NUMBER ? `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}` : '';

export type Lang = 'fr' | 'en';
export const LANGS: Lang[] = ['fr', 'en'];
/** Le français est à la racine, l'anglais sous /en. */
export const href = (lang: Lang, path: string) => (lang === 'fr' ? path : path === '/' ? '/en' : `/en${path}`);
export const loginUrl = () => `${APP_URL}/login`;
