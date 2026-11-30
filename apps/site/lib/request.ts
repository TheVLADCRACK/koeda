import 'server-only';
import { headers } from 'next/headers';

/** IP du visiteur derrière le proxy Hostinger. Utilisée seulement en mémoire (hachage, limitation), jamais stockée. */
export async function clientIp() {
  const h = await headers();
  return (h.get('cf-connecting-ip') ?? h.get('x-forwarded-for')?.split(',')[0] ?? h.get('x-real-ip') ?? '0.0.0.0').trim();
}

/** IP tronquée pour les journaux : /24 en IPv4, /48 en IPv6. */
export const ipPrefix = (ip: string) => (ip.includes(':') ? ip.split(':').slice(0, 3).join(':') + '::' : ip.split('.').slice(0, 3).join('.') + '.0');

export function deviceOf(ua: string) {
  const device = /ipad|tablet|(android(?!.*mobile))/i.test(ua) ? 'tablette' : /mobi|iphone|android/i.test(ua) ? 'mobile' : 'ordinateur';
  const browser = /edg\//i.test(ua) ? 'Edge' : /opr\/|opera/i.test(ua) ? 'Opera' : /samsungbrowser/i.test(ua) ? 'Samsung Internet' : /chrome|crios/i.test(ua) ? 'Chrome' : /firefox|fxios/i.test(ua) ? 'Firefox' : /safari/i.test(ua) ? 'Safari' : 'Autre';
  const os = /android/i.test(ua) ? 'Android' : /iphone|ipad|ipod/i.test(ua) ? 'iOS' : /cros/i.test(ua) ? 'ChromeOS' : /windows/i.test(ua) ? 'Windows' : /mac os/i.test(ua) ? 'macOS' : /linux/i.test(ua) ? 'Linux' : 'Autre';
  return { device, browser, os };
}

export const isBot = (ua: string) => !ua || /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|preview|headless|lighthouse|pingdom|uptime|curl|wget|python|axios|go-http/i.test(ua);
