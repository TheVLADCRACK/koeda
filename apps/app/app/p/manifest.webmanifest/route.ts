/** Manifeste de l'espace partenaire (installable) ; aucun service worker : rien de privé n'est mis en cache. */
export function GET() {
  return Response.json(
    { name: 'Koeda · Espace partenaire', short_name: 'Koeda', start_url: '/p', scope: '/p', display: 'standalone', background_color: '#ffffff', theme_color: '#ffffff', icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }] },
    { headers: { 'content-type': 'application/manifest+json' } },
  );
}
