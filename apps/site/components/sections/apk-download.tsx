'use client';

import { AndroidIcon, Download04Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useState } from 'react';

type T = { download: string; androidOnly: string; iosTitle: string; iosBody: string; desktopTitle: string; desktopBody: string };

/** Bouton adapté à l'appareil : Android → téléchargement direct ; iPhone → message ; ordinateur → QR code. */
export function ApkDownload({ t, meta, qr, href }: { t: T; meta: string; qr: string; href: string }) {
  const [os, setOs] = useState<'android' | 'ios' | 'desktop' | null>(null);
  useEffect(() => {
    const ua = navigator.userAgent;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lecture du navigateur après l'hydratation (absente au rendu serveur)
    setOs(/android/i.test(ua) ? 'android' : /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1) ? 'ios' : 'desktop');
  }, []);
  const button = (
    <a className="btn btn-primary apk-btn" href={href} data-track="apk_download" data-placement="livreur" download>
      <HugeiconsIcon icon={Download04Icon} className="ico" strokeWidth={1.8} />
      {t.download}
    </a>
  );
  return (
    <div className="apk-box">
      {os === 'ios' ? (
        <div className="banner info" role="status"><div><b>{t.iosTitle}</b><br />{t.iosBody}</div></div>
      ) : (
        button
      )}
      <p className="apk-meta"><HugeiconsIcon icon={AndroidIcon} size={16} />{meta ? `${meta} · ` : ''}{t.androidOnly}</p>
      {os === 'desktop' && (
        <div className="apk-qr">
          <div className="apk-qr-img" dangerouslySetInnerHTML={{ __html: qr }} />
          <div><b>{t.desktopTitle}</b><p className="muted">{t.desktopBody}</p></div>
        </div>
      )}
    </div>
  );
}
