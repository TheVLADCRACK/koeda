import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { notFound } from 'next/navigation';
import { Boot } from '@/components/layout/boot';
import { Consent } from '@/components/layout/consent';
import { Footer } from '@/components/layout/footer';
import { Header } from '@/components/layout/header';
import { StickyCta } from '@/components/layout/sticky-cta';
import { dict, isLang } from '@/content';
import { jsonLd, organizationLd, websiteLd } from '@/lib/seo';
import { href, LANGS, SITE_URL } from '@/lib/site';
import '../globals.css';

// Geist variable auto-hébergée (une seule graisse de fichier, préchargée, font-display: swap).
const geist = localFont({
  src: '../../../../packages/ui/assets/fonts/Geist-Variable.woff2',
  weight: '100 900',
  display: 'swap',
  variable: '--font-geist',
  fallback: ['system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
});

// Pas de dynamicParams = false ici : il s'appliquerait aux articles publiés après le build. La langue est contrôlée plus bas.
export const generateStaticParams = () => LANGS.map((lang) => ({ lang }));

export const viewport: Viewport = { themeColor: '#2B44D9', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  const t = dict(isLang(lang) ? lang : 'fr');
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: t.meta.defaultTitle, template: '%s · Koeda' },
    description: t.meta.defaultDescription,
    applicationName: 'Koeda',
    manifest: '/manifest.webmanifest',
    formatDetection: { telephone: false },
  };
}

export default async function LangLayout({ children, params }: { children: React.ReactNode; params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = dict(lang);
  return (
    <html lang={lang} className={geist.variable} suppressHydrationWarning>
      <head>
        {/* Active les animations d'apparition seulement si le JS tourne : sans JS, tout reste visible. */}
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd([organizationLd(), websiteLd()])} />
      </head>
      <body>
        <a href="#contenu" className="skip">{t.nav.skip}</a>
        <Header t={t} lang={lang} />
        <main id="contenu">{children}</main>
        <Footer t={t} lang={lang} />
        <StickyCta t={t} lang={lang} />
        <Consent t={t.consent} privacyHref={href(lang, '/legal/confidentialite')} />
        <Boot />
      </body>
    </html>
  );
}
