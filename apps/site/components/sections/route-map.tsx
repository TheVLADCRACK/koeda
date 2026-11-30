/**
 * Illustration animée : carte de quartier stylisée, trajets de livraison qui se tracent, livreurs qui avancent.
 * SVG en ligne (aucune requête). Mouvement continu en transform (offset-path), figé si mouvement réduit.
 */
const ROUTES = [
  'M60 300 C 140 280, 170 200, 250 190 S 380 120, 470 90',
  'M80 120 C 160 150, 210 250, 300 260 S 420 300, 500 250',
  'M40 210 C 120 210, 200 110, 300 120 S 430 200, 520 170',
];

export function RouteMap({ className = '' }: { className?: string }) {
  return (
    <svg className={`rmap ${className}`} viewBox="0 0 560 360" aria-hidden="true" data-anim>
      <defs>
        <pattern id="rmap-grid" width="28" height="28" patternUnits="userSpaceOnUse">
          <path d="M28 0H0V28" fill="none" stroke="#e8eaf2" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="560" height="360" rx="24" fill="#f7f8fc" />
      <rect width="560" height="360" rx="24" fill="url(#rmap-grid)" />
      {/* Îlots et rues */}
      {[[40, 40, 120, 60], [190, 30, 90, 70], [330, 40, 150, 50], [60, 150, 90, 80], [370, 140, 120, 70], [180, 290, 140, 50], [400, 270, 110, 60]].map(([x, y, w, h], i) => (
        <rect key={i} x={x} y={y} width={w} height={h} rx="10" fill="#eceef6" />
      ))}
      <path d="M0 250 H560 M160 0 V360 M350 0 V360" stroke="#ffffff" strokeWidth="14" />
      {ROUTES.map((d, i) => (
        <g key={d}>
          <path d={d} className="rmap-route" style={{ animationDelay: `${i * 0.5}s` }} />
          <circle r="6" className="rmap-rider" style={{ offsetPath: `path('${d}')`, animationDelay: `${i * 1.3}s` }} />
        </g>
      ))}
      {[[60, 300], [80, 120], [40, 210]].map(([x, y], i) => (
        <circle key={`o${i}`} cx={x} cy={y} r="7" fill="#fff" stroke="#2b44d9" strokeWidth="3" />
      ))}
      {[[470, 90], [500, 250], [520, 170]].map(([x, y], i) => (
        <g key={`p${i}`} transform={`translate(${x} ${y})`}>
          <circle r="16" className="rmap-ping" style={{ animationDelay: `${i * 0.7}s` }} />
          <path d="M0 -14 C 8 -14, 12 -8, 12 -3 C 12 5, 0 14, 0 14 C 0 14, -12 5, -12 -3 C -12 -8, -8 -14, 0 -14 Z" fill="#1fb866" />
          <circle cy="-4" r="4" fill="#fff" />
        </g>
      ))}
    </svg>
  );
}
