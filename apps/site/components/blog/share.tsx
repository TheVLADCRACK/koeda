'use client';

import { Copy01Icon, Facebook01Icon, Linkedin01Icon, WhatsappIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

/** Partage : WhatsApp en premier (canal principal de la cible), puis Facebook, LinkedIn, copie du lien. */
export function Share({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false);
  const u = encodeURIComponent(url);
  const track = () => window.koedaTrack?.('share', 'article');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
      track();
    } catch (e) {
      console.warn('[partage] copie impossible', e);
    }
  };
  return (
    <div className="share">
      <span className="share-l">Partager</span>
      <a className="share-b share-wa" href={`https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`} target="_blank" rel="noopener" onClick={track} aria-label="Partager sur WhatsApp"><HugeiconsIcon icon={WhatsappIcon} size={18} />WhatsApp</a>
      <a className="share-b share-fb" href={`https://www.facebook.com/sharer/sharer.php?u=${u}`} target="_blank" rel="noopener" onClick={track} aria-label="Partager sur Facebook"><HugeiconsIcon icon={Facebook01Icon} size={18} />Facebook</a>
      <a className="share-b share-li" href={`https://www.linkedin.com/sharing/share-offsite/?url=${u}`} target="_blank" rel="noopener" onClick={track} aria-label="Partager sur LinkedIn"><HugeiconsIcon icon={Linkedin01Icon} size={18} />LinkedIn</a>
      <button type="button" className={`share-b ${copied ? 'ok' : ''}`} onClick={copy} aria-live="polite"><HugeiconsIcon icon={Copy01Icon} size={18} />{copied ? 'Lien copié' : 'Copier le lien'}</button>
    </div>
  );
}
