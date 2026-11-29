'use client';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

/** Agence choisie, gardée dans un cookie (vérifiée par le serveur). */
export function rememberAgency(id: string) {
  document.cookie = `koeda_pa=${id}; Path=/; Max-Age=31536000; SameSite=Lax`;
}

/** Agence courante (P-10) : le choix est gardé dans un cookie, vérifié par le serveur à chaque requête. */
export function AgencySwitch({ agencies, current, compact }: { agencies: { id: string; name: string; prefix: string }[]; current: string; compact?: boolean }) {
  const t = useTranslations('partner');
  const router = useRouter();
  const a = agencies.find((x) => x.id === current)!;
  const pick = (id: string) => {
    rememberAgency(id);
    router.refresh();
  };
  return (
    <label className="chip" style={compact ? { fontSize: 12 } : undefined}>
      {!compact && <span className="ag-logo" style={{ width: 20, height: 20, fontSize: 8, borderRadius: 6 }} aria-hidden="true">{a.prefix}</span>}
      {!compact && t('agency')}
      {agencies.length > 1 ? (
        <select aria-label={t('agency')} value={current} onChange={(e) => pick(e.target.value)}>
          {agencies.map((x) => (
            <option key={x.id} value={x.id}>{x.name}</option>
          ))}
        </select>
      ) : (
        <b style={{ color: 'var(--text)', fontWeight: 500 }}>{a.name}</b>
      )}
    </label>
  );
}

/**
 * Temps réel (SSE) : chaque changement d'une de SES commandes rafraîchit l'écran ;
 * notification du navigateur si l'onglet est caché et que le partenaire l'a autorisée (P-10).
 */
export function PartnerLive() {
  const t = useTranslations('partner');
  const router = useRouter();
  const [online, setOnline] = useState(true);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    const es = new EventSource('/api/p/events');
    es.addEventListener('ready', () => setOnline(true));
    es.addEventListener('order', (msg) => {
      const e = JSON.parse((msg as MessageEvent<string>).data) as { status: string; event: string };
      clearTimeout(timer.current);
      timer.current = setTimeout(() => router.refresh(), 300);
      if (document.hidden && 'Notification' in window && Notification.permission === 'granted' && (e.event === 'delivered' || e.event === 'failed')) {
        new Notification('Koeda', { body: t(e.event === 'delivered' ? 'live.delivered' : 'live.failed'), tag: 'koeda-partner' });
      }
    });
    es.onerror = () => setOnline(false);
    return () => {
      es.close();
      clearTimeout(timer.current);
    };
  }, [router, t]);
  return (
    <span className="muted" style={{ fontSize: 13, display: 'flex', gap: 6, alignItems: 'center' }} role="status">
      <i className={`live ${online ? '' : 'off'}`} />
      {t(online ? 'live.on' : 'live.off')}
    </span>
  );
}
