'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { Dict } from '@/content';

// Bandeau de consentement. Les pixels publicitaires ne sont chargés qu'après « Tout accepter »
// (ou acceptation des cookies publicitaires). Le refus est aussi simple que l'acceptation.
const KEY = 'koeda_consent';
type Choice = { marketing: boolean; at: number };

type PixelConf = { platform: string; pixelId: string; extra?: Record<string, string>; testCode?: string };

function readChoice(): Choice | null {
  try {
    const v = localStorage.getItem(KEY);
    const c = v ? (JSON.parse(v) as Choice) : null;
    return c && Date.now() - c.at < 180 * 864e5 ? c : null; // redemandé après 6 mois
  } catch {
    return null; // stockage bloqué : le bandeau réapparaît, aucun pixel n'est chargé
  }
}

function inject(src: string, onload?: () => void) {
  const s = document.createElement('script');
  s.src = src;
  s.async = true;
  if (onload) s.onload = onload;
  document.head.appendChild(s);
}

/** Charge les pixels activés dans l'admin et expose window.koedaPixels.track (même identifiant que le serveur). */
async function loadPixels() {
  const res = await fetch('/api/pixels-config');
  if (!res.ok) return;
  const list = (await res.json()) as PixelConf[];
  const w = window as unknown as Record<string, unknown> & Window;
  const trackers: ((name: string, id: string) => void)[] = [];
  const map: { meta: Record<string, string>; tiktok: Record<string, string> } = {
    meta: { pv: 'PageView', signup_click: 'InitiateCheckout', whatsapp_click: 'Contact', demo_request: 'Lead', apk_download: 'Download', simulation: 'ViewContent' },
    tiktok: { signup_click: 'ClickButton', whatsapp_click: 'Contact', demo_request: 'SubmitForm', apk_download: 'Download', simulation: 'ViewContent' },
  };
  for (const p of list) {
    if (p.platform === 'meta') {
      /* eslint-disable */
      (function (f: any, b: any, e: string, v: string) {
        if (f.fbq) return;
        const n: any = (f.fbq = function (...a: unknown[]) { n.callMethod ? n.callMethod(...a) : n.queue.push(a); });
        f._fbq = n; n.push = n; n.loaded = true; n.version = '2.0'; n.queue = [];
        inject(v);
      })(w, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
      /* eslint-enable */
      const fbq = w.fbq as (...a: unknown[]) => void;
      fbq('init', p.pixelId);
      fbq('track', 'PageView');
      trackers.push((name, id) => map.meta[name] && fbq('track', map.meta[name], {}, { eventID: id }));
    } else if (p.platform === 'tiktok') {
      inject(`https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${encodeURIComponent(p.pixelId)}&lib=ttq`, () => {
        const ttq = w.ttq as { page: () => void; track: (n: string, d: object, o: object) => void } | undefined;
        ttq?.page();
      });
      w.TiktokAnalyticsObject = 'ttq';
      trackers.push((name, id) => {
        const ttq = w.ttq as { track?: (n: string, d: object, o: object) => void } | undefined;
        if (map.tiktok[name]) ttq?.track?.(map.tiktok[name], {}, { event_id: id });
      });
    } else if (p.platform === 'snapchat') {
      inject('https://sc-static.net/scevent.min.js', () => {
        const snaptr = w.snaptr as ((...a: unknown[]) => void) | undefined;
        snaptr?.('init', p.pixelId);
        snaptr?.('track', 'PAGE_VIEW');
      });
      trackers.push((name, id) => {
        const snaptr = w.snaptr as ((...a: unknown[]) => void) | undefined;
        if (name === 'demo_request' || name === 'whatsapp_click') snaptr?.('track', 'SIGN_UP', { client_dedup_id: id });
      });
    } else if (p.platform === 'linkedin') {
      w._linkedin_partner_id = p.pixelId;
      inject('https://snap.licdn.com/li.lms-analytics/insight.min.js');
    } else if (p.platform === 'ga4' || p.platform === 'google_ads') {
      inject(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(p.pixelId)}`);
      w.dataLayer = (w.dataLayer as unknown[]) ?? [];
      const gtag = (...a: unknown[]) => (w.dataLayer as unknown[]).push(a);
      w.gtag = gtag;
      gtag('js', new Date());
      gtag('config', p.pixelId);
      trackers.push((name, id) => gtag('event', name, { event_id: id }));
    }
  }
  window.koedaPixels = { track: (name, id) => trackers.forEach((t) => t(name, id)) };
}

export function Consent({ t, privacyHref }: { t: Dict['consent']; privacyHref: string }) {
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState(false);
  const [marketing, setMarketing] = useState(false);

  useEffect(() => {
    const c = readChoice();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lecture du navigateur après l'hydratation (absente au rendu serveur)
    if (!c) setOpen(true);
    else if (c.marketing) loadPixels().catch((e) => console.warn('[pixels] chargement impossible', e));
    const reopen = (e: Event) => {
      if ((e.target as HTMLElement).closest('[data-consent-open]')) {
        setMarketing(readChoice()?.marketing ?? false);
        setCustom(true);
        setOpen(true);
      }
    };
    document.addEventListener('click', reopen);
    return () => document.removeEventListener('click', reopen);
  }, []);

  const save = (m: boolean) => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ marketing: m, at: Date.now() }));
    } catch (e) {
      console.warn('[consentement] enregistrement impossible', e);
    }
    setOpen(false);
    if (m && !window.koedaPixels) loadPixels().catch((e) => console.warn('[pixels] chargement impossible', e));
    if (!m && window.koedaPixels) location.reload(); // retrait du consentement : on décharge les pixels
  };

  if (!open) return null;
  return (
    <div className="consent" role="dialog" aria-modal="false" aria-labelledby="consent-t">
      <p id="consent-t" className="consent-t">{t.title}</p>
      <p className="consent-b">
        {t.body} <Link href={privacyHref} className="link">{t.more}</Link>
      </p>
      {custom && (
        <label className="consent-opt">
          <input type="checkbox" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} />
          <span>{t.marketing}</span>
        </label>
      )}
      <div className="consent-actions">
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => save(false)}>{t.reject}</button>
        {custom ? (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => save(marketing)}>{t.save}</button>
        ) : (
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCustom(true)}>{t.customize}</button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => save(true)}>{t.accept}</button>
          </>
        )}
      </div>
    </div>
  );
}
