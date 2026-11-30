'use client';
import { Notification01Icon } from '@hugeicons/core-free-icons';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Dialog } from '../form/dialog';

type Item = { id: string; title: string; body: string; cta: string | null; ctaUrl: string | null };
const send = (id: string, kind: 'view' | 'click' | 'dismiss') =>
  fetch(`/api/announcements/${id}/event`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind }) }).catch((e: unknown) => console.warn('Statistique non envoyée', e));

/** Message du centre d'alertes (C-31) : une fenêtre à la prochaine ouverture du back-office ; vue, clic, fermeture comptés. */
export function Announcement() {
  const t = useTranslations('common');
  const router = useRouter();
  const [item, setItem] = useState<Item | null>(null);
  useEffect(() => {
    void fetch('/api/announcements/current')
      .then((r) => (r.ok ? (r.json() as Promise<{ item: Item | null }>) : { item: null }))
      .then(({ item: x }) => {
        if (!x) return;
        setItem(x);
        void send(x.id, 'view');
      })
      .catch((e: unknown) => console.warn('Message non chargé', e));
  }, []);
  if (!item) return null;
  const close = (kind: 'click' | 'dismiss') => {
    void send(item.id, kind);
    setItem(null);
    if (kind === 'click' && item.ctaUrl) router.push(item.ctaUrl);
  };
  return (
    <Dialog
      open
      className="info"
      onClose={() => close('dismiss')}
      title={item.title}
      icon={Notification01Icon}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={() => close('dismiss')}>{t('later')}</button>
          {item.cta && <button type="button" className="btn btn-primary" onClick={() => close('click')}>{item.cta}</button>}
        </>
      }
    >
      <p style={{ margin: 0, whiteSpace: 'pre-wrap', textAlign: 'center' }}>{item.body}</p>
    </Dialog>
  );
}
