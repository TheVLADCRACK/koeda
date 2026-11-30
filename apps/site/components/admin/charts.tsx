// Graphiques SVG rendus côté serveur (aucune bibliothèque, aucun JavaScript envoyé).
export function DailyChart({ data }: { data: { day: string; visitors: number; signup_clicks: number }[] }) {
  const W = 760, H = 220, P = 24;
  const max = Math.max(1, ...data.map((d) => d.visitors));
  const cmax = Math.max(1, ...data.map((d) => d.signup_clicks));
  const x = (i: number) => P + (i * (W - 2 * P)) / Math.max(1, data.length - 1);
  const y = (v: number) => H - P - (v / max) * (H - 2 * P);
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(d.visitors).toFixed(1)}`).join(' ');
  const bw = Math.max(2, (W - 2 * P) / data.length - 3);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label="Visiteurs par jour et clics d’inscription">
      <defs><linearGradient id="g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#2b44d9" stopOpacity=".16" /><stop offset="1" stopColor="#2b44d9" stopOpacity="0" /></linearGradient></defs>
      {[0.25, 0.5, 0.75, 1].map((g) => <line key={g} x1={P} x2={W - P} y1={H - P - g * (H - 2 * P)} y2={H - P - g * (H - 2 * P)} stroke="#edeff2" strokeDasharray="3 4" />)}
      {data.map((d, i) => <rect key={d.day} x={x(i) - bw / 2} width={bw} y={H - P - (d.signup_clicks / cmax) * (H - 2 * P) * 0.5} height={(d.signup_clicks / cmax) * (H - 2 * P) * 0.5} rx="2" fill="#1fb866" opacity=".55"><title>{`${d.day} : ${d.signup_clicks} clic(s)`}</title></rect>)}
      {data.length > 1 && <path d={`${line} L${x(data.length - 1)} ${H - P} L${x(0)} ${H - P} Z`} fill="url(#g)" />}
      <path d={line} fill="none" stroke="#2b44d9" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      <text x={P} y={14} fontSize="11" fill="#8a90a0">max {max} visiteurs</text>
      <text x={P} y={H - 6} fontSize="10" fill="#8a90a0">{data[0]?.day}</text>
      <text x={W - P} y={H - 6} fontSize="10" fill="#8a90a0" textAnchor="end">{data.at(-1)?.day}</text>
    </svg>
  );
}

export function Bars({ rows, label }: { rows: { k: string; v: number }[]; label?: (k: string) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.v));
  if (!rows.length) return <p className="muted">Pas encore de données.</p>;
  return (
    <div className="bars">
      {rows.map((r) => (
        <div key={r.k} className="bar-r">
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label ? label(r.k) : r.k}</span><b className="num">{r.v}</b>
          <span className="bar-t"><i style={{ width: `${(r.v / max) * 100}%` }} /></span>
        </div>
      ))}
    </div>
  );
}

export function Kpi({ label, v, prev, pct }: { label: string; v: number; prev?: number; pct?: boolean }) {
  const delta = prev ? Math.round(((v - prev) / prev) * 100) : null;
  return (
    <div className="k">
      <div className="k-l">{label}</div>
      <div className="k-v">{pct ? `${v} %` : new Intl.NumberFormat('fr-FR').format(v)}</div>
      {delta !== null && <div className={`k-d ${delta >= 0 ? 'up' : 'down'}`}>{delta >= 0 ? '▲' : '▼'} {Math.abs(delta)} % vs période précédente</div>}
    </div>
  );
}
