import QRCode from 'qrcode';
import { ApkDownload } from '@/components/sections/apk-download';
import { Faq } from '@/components/sections/faq';
import { env } from '@/lib/env';
import { latestRelease, releaseHistory, humanSize } from '@/lib/apk';
import { pageCtx } from '@/lib/page';
import { jsonLd, pageMeta } from '@/lib/seo';
import { fill } from '@/content';
import { href, SITE_URL } from '@/lib/site';
import { Demo } from '@/components/demos/demo';

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, t } = await pageCtx(params);
  return pageMeta(lang, '/livreur', t.driverPage.title, t.driverPage.sub);
}

export default async function DriverApp({ params }: { params: Promise<{ lang: string }> }) {
  const { lang, t } = await pageCtx(params);
  const d = t.driverPage;
  const apkUrl = env().NEXT_PUBLIC_DRIVER_APK_URL;
  const [rel, history] = await Promise.all([latestRelease(), releaseHistory(6).catch(() => [])]);
  // QR code généré côté serveur (SVG en ligne, aucune bibliothèque envoyée au navigateur).
  const qr = await QRCode.toString(`${SITE_URL}${href(lang, '/livreur')}`, { type: 'svg', margin: 1, color: { dark: '#0e1747', light: '#ffffff' } });
  const dateFmt = new Intl.DateTimeFormat(lang === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const meta = rel ? `${fill(d.version, { v: rel.version })} · ${humanSize(rel.bytes)} · ${fill(d.date, { d: dateFmt.format(rel.publishedAt ?? rel.createdAt) })}` : '';
  const app = rel && {
    '@context': 'https://schema.org', '@type': 'MobileApplication', name: 'Koeda Livreur', operatingSystem: `Android ${rel.minAndroid}+`,
    applicationCategory: 'BusinessApplication', softwareVersion: rel.version, fileSize: humanSize(rel.bytes), downloadUrl: `${SITE_URL}/livreur/telecharger`,
    offers: { '@type': 'Offer', price: 0, priceCurrency: 'XAF' }, publisher: { '@id': `${SITE_URL}/#org` },
  };

  return (
    <>
      {app && <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(app)} />}
      <section className="hero livreur-hero">
        <div className="wrap grid-2">
          <div>
            <h1 className="h-display">{d.title}</h1>
            <p className="lead">{d.sub}</p>
            {/* Lien de publication (NEXT_PUBLIC_DRIVER_APK_URL) en priorité, sinon l'APK envoyée dans l'admin. */}
            {apkUrl || rel ? <ApkDownload t={{ ...d, download: t.cta.download }} meta={meta} qr={qr} href={apkUrl ?? '/livreur/telecharger'} /> : <div className="banner warn" style={{ marginTop: 24 }}>{d.none}</div>}
          </div>
          <div className="rv-scale"><Demo name="driver" lang={lang} /></div>
        </div>
      </section>

      <section className="sec">
        <div className="wrap">
          <h2 className="h-sec rv">{d.stepsTitle}</h2>
          <ol className="install">
            {d.steps.map((s, i) => (
              <li key={s.title} className="card card-pad rv" style={{ '--d': `${i * 70}ms` } as React.CSSProperties}>
                <span className="install-n num" aria-hidden="true">{i + 1}</span>
                <InstallArt step={i} />
                <h3 className="h-card">{s.title}</h3>
                <p className="muted">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="sec sec-soft">
        <div className="wrap faq-wrap">
          <div className="sec-head"><h2 className="h-sec">{d.troubleTitle}</h2></div>
          <Faq items={d.trouble} />
        </div>
      </section>

      {rel && (
        <section className="sec">
          <div className="wrap grid-2" style={{ alignItems: 'start' }}>
            <div>
              <h2 className="h-card">{d.notesTitle} {rel.version}</h2>
              <p className="notes">{rel.notes || '—'}</p>
              {history.length > 1 && (
                <>
                  <h2 className="h-card" style={{ marginTop: 28 }}>{d.historyTitle}</h2>
                  <ul className="hist">{history.slice(1).map((h) => <li key={h.id}><b>{h.version}</b> · {dateFmt.format(h.publishedAt ?? h.createdAt)}{h.notes ? ` — ${h.notes.split('\n')[0]}` : ''}</li>)}</ul>
                </>
              )}
            </div>
            <div className="card card-pad">
              <h2 className="h-card">{d.shaTitle}</h2>
              <p className="muted">{d.shaBody}</p>
              <code className="sha">{rel.sha256}</code>
            </div>
          </div>
          <p className="wrap muted small-note" style={{ marginTop: 32 }}>{d.agencyNote}</p>
        </section>
      )}
    </>
  );
}

/** Petites illustrations animées des étapes (SVG en ligne, trait 2 px, touche d'indigo). */
function InstallArt({ step }: { step: number }) {
  return (
    <svg className={`iart iart-${step}`} viewBox="0 0 120 80" aria-hidden="true" data-anim>
      <rect x="38" y="4" width="44" height="72" rx="9" fill="#fff" stroke="#0e1747" strokeWidth="2" />
      <rect x="54" y="8" width="12" height="3" rx="1.5" fill="#dde1e7" />
      {step === 0 && <><path className="iart-arrow" d="M60 22v26m-9-9 9 9 9-9" fill="none" stroke="#2b44d9" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /><rect x="48" y="56" width="24" height="4" rx="2" fill="#2b44d9" opacity=".25" /></>}
      {step === 1 && <><rect x="45" y="26" width="30" height="10" rx="5" fill="#ebeefc" /><circle className="iart-knob" cx="51" cy="31" r="4" fill="#2b44d9" /><rect x="45" y="44" width="30" height="4" rx="2" fill="#dde1e7" /><rect x="45" y="52" width="20" height="4" rx="2" fill="#dde1e7" /></>}
      {step === 2 && <><rect x="46" y="30" width="28" height="6" rx="3" fill="#ebeefc" /><rect className="iart-bar" x="46" y="30" width="28" height="6" rx="3" fill="#2b44d9" /><rect x="48" y="50" width="24" height="10" rx="5" fill="#2b44d9" /></>}
      {step === 3 && <><circle cx="60" cy="32" r="11" fill="#e8f8ef" /><path className="iart-check" d="M54 32l4 4 8-8" fill="none" stroke="#1fb866" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />{[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={44 + i * 6} y="52" width="4" height="8" rx="1.5" fill="#0e1747" opacity=".7" />)}</>}
    </svg>
  );
}
