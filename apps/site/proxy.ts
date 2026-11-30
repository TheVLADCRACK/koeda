import { NextResponse, type NextRequest } from 'next/server';

// Le français est servi à la racine (réécriture interne vers /fr), l'anglais sous /en.
// /fr/... n'est jamais une adresse publique : redirection 301 vers la racine pour éviter le contenu dupliqué.
export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const url = req.nextUrl.clone();

  // Requête déjà réécrite par ce proxy (en production, la réécriture repasse ici) : on la laisse passer.
  if (req.headers.get('x-koeda-rewrite') === '1') return NextResponse.next();
  if (pathname === '/fr' || pathname.startsWith('/fr/')) {
    url.pathname = pathname.slice(3) || '/';
    return NextResponse.redirect(url, 301);
  }
  // Barre oblique finale : une seule forme d'adresse.
  if (pathname.length > 1 && pathname.endsWith('/')) {
    url.pathname = pathname.replace(/\/+$/, '');
    return NextResponse.redirect(url, 301);
  }
  if (pathname === '/en' || pathname.startsWith('/en/')) return NextResponse.next();
  url.pathname = `/fr${pathname === '/' ? '' : pathname}`;
  url.search = search;
  const headers = new Headers(req.headers);
  headers.set('x-koeda-rewrite', '1');
  return NextResponse.rewrite(url, { request: { headers } });
}

export const config = {
  // Ni l'admin, ni l'API, ni les fichiers techniques ne passent par la réécriture de langue.
  matcher: [
    '/((?!api|blog/admin|_next|og|sitemaps|indexnow-key|fonts|brand|img|flags|favicon|icon|apple-icon|manifest.webmanifest|robots.txt|sitemap|llms|\\.well-known|livreur/telecharger|blog/rss.xml|.*\\.(?:svg|png|jpg|jpeg|webp|avif|ico|txt|xml|woff2|apk|js|css|map)$).*)',
  ],
};
