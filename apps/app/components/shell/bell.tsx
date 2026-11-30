'use client';
import { Cancel01Icon, Delete02Icon, BellRingIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { api } from '../team/api';

type Item = { id: string; kind: string; data: Record<string, string | number>; link: string; read: boolean; at: string };

/** Centre de notifications (A-36) : cloche avec non-lues, groupes par jour, croix ou balayage, corbeille rouge. */
export function Bell({ unread, base = '/api/notifications' }: { unread: number; base?: string }) {
  const t = useTranslations('notifCenter');
  const tn = useTranslations('notif');
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Item[] | null>(null);
  const [count, setCount] = useState(unread);
  const [now, setNow] = useState(0);
  const panel = useRef<HTMLDivElement>(null);

  async function show() {
    setOpen(true);
    setNow(Date.now());
    const r = await api<{ items: Item[] }>(base, 'GET');
    if (r.ok) setItems(r.data.items);
    if (count) {
      setCount(0);
      void api(`${base}/read`, 'POST', {});
    }
  }
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !panel.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);
  // Nouvelle notification pendant que la page est ouverte (événements temps réel déjà reçus par LiveUpdates).
  useEffect(() => {
    const bump = () => setCount((n) => n + 1);
    window.addEventListener('koeda-notification', bump);
    return () => window.removeEventListener('koeda-notification', bump);
  }, []);

  const remove = (id?: string) => {
    setItems((list) => (id ? (list ?? []).filter((x) => x.id !== id) : []));
    void api(`${base}${id ? `/${id}` : ''}`, 'DELETE');
  };
  const day = (iso: string) => {
    const d = new Date(iso);
    const today = new Date(now);
    const y = new Date(now - 86_400_000);
    return d.toDateString() === today.toDateString() ? t('today') : d.toDateString() === y.toDateString() ? t('yesterday') : t('older');
  };
  const ago = (iso: string) => {
    const min = Math.round((now - Date.parse(iso)) / 60_000);
    if (min < 1) return t('ago.now');
    if (min < 60) return t('ago.min', { n: min });
    if (min < 24 * 60) return t('ago.h', { n: Math.round(min / 60) });
    return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
  };
  const text = (x: Item) => {
    const k = x.kind as never;
    return tn.has(`${x.kind}.title` as never) ? { title: tn(`${k}.title` as never, x.data as never), body: tn(`${k}.text` as never, x.data as never) } : { title: x.kind, body: '' };
  };
  const groups = (items ?? []).reduce<Record<string, Item[]>>((g, x) => ((g[day(x.at)] ??= []).push(x), g), {});

  return (
    <div ref={panel} style={{ position: 'relative' }}>
      <button type="button" className="btn btn-ghost btn-sm" aria-label={t('open')} aria-expanded={open} onClick={() => (open ? setOpen(false) : void show())}>
        <HugeiconsIcon icon={BellRingIcon} className="ico" />
        {count > 0 && <span className="cnt red">{count}</span>}
      </button>
      {open && (
        <div className="card" role="dialog" aria-label={t('title')} style={{ position: 'absolute', right: 0, top: 40, width: 360, maxWidth: 'calc(100vw - 24px)', zIndex: 45, boxShadow: 'var(--shadow-pop)' }}>
          <div className="card-h" style={{ display: 'flex', alignItems: 'center' }}>
            <h2 style={{ flex: 1 }}>{t('title')}</h2>
            {!!items?.length && (
              <button type="button" className="btn btn-ghost btn-sm" aria-label={t('clear')} style={{ color: 'var(--danger)' }} onClick={() => confirm(t('clearConfirm')) && remove()}>
                <HugeiconsIcon icon={Delete02Icon} className="ico" />
              </button>
            )}
          </div>
          <div style={{ maxHeight: 420, overflowY: 'auto' }}>
            {!items && <div className="card-b"><span className="spin" /></div>}
            {items?.length === 0 && <p className="muted card-b">{t('empty')}</p>}
            {Object.entries(groups).map(([g, list]) => (
              <div key={g}>
                <div className="nav-h" style={{ padding: '8px 16px 4px' }}>{g.toUpperCase()}</div>
                {list.map((x) => (
                  <Row key={x.id} item={x} text={text(x)} ago={ago(x.at)} label={t('remove')} onRemove={() => remove(x.id)} onOpen={() => setOpen(false)} />
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** Une notification : lien vers la section ; croix au survol, balayage vers la gauche sur mobile. */
function Row({ item, text, ago, label, onRemove, onOpen }: { item: Item; text: { title: string; body: string }; ago: string; label: string; onRemove: () => void; onOpen: () => void }) {
  const [dx, setDx] = useState(0);
  const start = useRef<number | null>(null);
  return (
    <div
      className="notif-row"
      style={{ transform: `translateX(${Math.min(0, dx)}px)`, opacity: dx < -60 ? 0.5 : 1 }}
      onPointerDown={(e) => e.pointerType === 'touch' && (start.current = e.clientX)}
      onPointerMove={(e) => start.current !== null && setDx(e.clientX - start.current)}
      onPointerUp={() => {
        if (dx < -80) onRemove();
        start.current = null;
        setDx(0);
      }}
    >
      <Link href={item.link} onClick={onOpen} style={{ flex: 1, minWidth: 0 }}>
        <b style={{ display: 'block', fontWeight: item.read ? 500 : 600 }}>{text.title}</b>
        <span className="muted" style={{ fontSize: 13 }}>{text.body ? `${text.body} · ` : ''}{ago}</span>
      </Link>
      <button type="button" className="btn btn-ghost btn-sm notif-x" aria-label={label} onClick={onRemove}>
        <HugeiconsIcon icon={Cancel01Icon} className="ico" />
      </button>
    </div>
  );
}
