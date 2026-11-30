import { ImageResponse } from 'next/og';

// Image Open Graph générée à partir du titre (1200 × 630) quand l'article ou la page n'en fournit pas.
export async function GET(req: Request) {
  const title = (new URL(req.url).searchParams.get('title') ?? 'Koeda').slice(0, 120);
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 72, background: 'linear-gradient(135deg, #0e1747 0%, #2b44d9 100%)', color: '#fff', fontFamily: 'sans-serif' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 34, fontWeight: 700 }}>
          <div style={{ width: 52, height: 52, borderRadius: 14, background: '#fff', color: '#2b44d9', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 34 }}>K</div>
          Koeda
        </div>
        <div style={{ fontSize: title.length > 60 ? 58 : 70, fontWeight: 700, lineHeight: 1.1, letterSpacing: -1.5, display: 'flex' }}>{title}</div>
        <div style={{ fontSize: 26, color: '#c3c9ea', display: 'flex' }}>Commandes, livreurs et argent des livraisons, au même endroit</div>
      </div>
    ),
    { width: 1200, height: 630, headers: { 'Cache-Control': 'public, max-age=86400, immutable' } },
  );
}
