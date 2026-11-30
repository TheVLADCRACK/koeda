import type { Metadata } from 'next';
import { dict } from '@/content';
import { href, SITE_URL, type Lang } from './site';

/** Métadonnées d'une page : titre et description uniques, canonique, alternatives de langue, Open Graph. */
export function pageMeta(lang: Lang, path: string, title: string, description: string, opts: { noindex?: boolean; image?: string; translated?: boolean } = {}): Metadata {
  const t = dict(lang);
  const url = `${SITE_URL}${href(lang, path)}`;
  const translated = opts.translated ?? true;
  return {
    title,
    description,
    alternates: {
      canonical: url,
      languages: translated ? { fr: `${SITE_URL}${href('fr', path)}`, en: `${SITE_URL}${href('en', path)}`, 'x-default': `${SITE_URL}${href('fr', path)}` } : undefined,
    },
    robots: opts.noindex ? { index: false, follow: true } : undefined,
    openGraph: {
      type: 'website', url, title, description, siteName: t.meta.siteName, locale: lang === 'fr' ? 'fr_FR' : 'en_US',
      images: [{ url: opts.image ?? `${SITE_URL}/og?title=${encodeURIComponent(title)}`, width: 1200, height: 630, alt: title }],
    },
    twitter: { card: 'summary_large_image', title, description },
  };
}

export const jsonLd = (data: object) => ({ __html: JSON.stringify(data).replace(/</g, '\\u003c') });

export function organizationLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${SITE_URL}/#org`,
    name: 'Koeda',
    url: SITE_URL,
    logo: `${SITE_URL}/brand/koeda-icon-brand.svg`,
    parentOrganization: { '@type': 'Organization', name: 'Nerix' },
    address: { '@type': 'PostalAddress', addressLocality: 'Yaoundé', addressCountry: 'CM' },
  };
}

export function websiteLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#site`,
    url: SITE_URL,
    name: 'Koeda',
    inLanguage: ['fr', 'en'],
    publisher: { '@id': `${SITE_URL}/#org` },
    potentialAction: { '@type': 'SearchAction', target: `${SITE_URL}/blog?q={search_term_string}`, 'query-input': 'required name=search_term_string' },
  };
}

export function breadcrumbLd(items: [string, string][]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${SITE_URL}${path}` })),
  };
}

export function faqLd(items: { q: string; a: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((i) => ({ '@type': 'Question', name: i.q, acceptedAnswer: { '@type': 'Answer', text: i.a } })),
  };
}

/** SoftwareApplication avec les offres réelles (lues dans l'app). */
export function softwareLd(lang: Lang, pricing: { currency: string; plans: Record<string, number> } | null) {
  const t = dict(lang);
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'Koeda',
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web, Android',
    description: t.meta.defaultDescription,
    url: SITE_URL,
    publisher: { '@id': `${SITE_URL}/#org` },
    offers: pricing
      ? Object.entries(pricing.plans).map(([id, price]) => ({ '@type': 'Offer', name: t.pricing.plans[id as 'pro'].name, price, priceCurrency: pricing.currency, url: `${SITE_URL}${href(lang, '/tarifs')}` }))
      : undefined,
  };
}
