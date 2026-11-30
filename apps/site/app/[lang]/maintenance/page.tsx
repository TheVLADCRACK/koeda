import { StatusCheck } from '@/components/sections/status-check';
import { pageCtx } from '@/lib/page';
import { pageMeta } from '@/lib/seo';

// Page de secours servie par le site (hébergé hors du VPS) : reste visible quand l'application est en panne.
export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, t } = await pageCtx(params);
  return pageMeta(lang, '/maintenance', t.maintenance.title, t.maintenance.body, { noindex: true });
}

export default async function Maintenance({ params }: { params: Promise<{ lang: string }> }) {
  const { t } = await pageCtx(params);
  return (
    <section className="sec status-page">
      <div className="wrap center" style={{ maxWidth: 680 }}>
        <ServersDown />
        <h1 className="h-sec">{t.maintenance.title}</h1>
        <p className="lead center">{t.maintenance.body}</p>
        <div style={{ marginTop: 28 }}><StatusCheck t={t.maintenance} /></div>
      </div>
    </section>
  );
}

/** Illustration statique : deux serveurs, voyants éteints et un témoin rouge. */
function ServersDown() {
  const rack = (y: number) => (
    <g key={y}>
      <rect x="40" y={y} width="160" height="44" rx="10" fill="#fff" stroke="#c9cede" strokeWidth="2" />
      <rect x="58" y={y + 17} width="64" height="10" rx="5" fill="#eef0f5" />
      <circle cx="160" cy={y + 22} r="5" fill="#d5d9e4" />
      <circle cx="178" cy={y + 22} r="5" fill={y === 40 ? '#e5484d' : '#d5d9e4'} />
    </g>
  );
  return (
    <svg viewBox="0 0 240 170" width="240" height="170" role="img" aria-label="Serveurs hors service" style={{ display: 'block', margin: '0 auto 28px' }}>
      {[40, 96].map(rack)}
      <path d="M120 150v-6M104 156h32" stroke="#c9cede" strokeWidth="2" strokeLinecap="round" />
      <circle cx="200" cy="34" r="14" fill="#fdecec" />
      <path d="M194 28l12 12M206 28l-12 12" stroke="#e5484d" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}
