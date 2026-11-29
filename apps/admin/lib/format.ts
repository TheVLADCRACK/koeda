import { formatMoney } from '@koeda/core';

export const fcfa = (n: number, currency = 'XAF') => formatMoney(n, currency, currency === 'XAF' || currency === 'XOF' ? 0 : 2, 'fr');
export const date = (iso: string | Date, o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) => new Intl.DateTimeFormat('fr', { timeZone: 'Africa/Douala', ...o }).format(new Date(iso));
export const dateTime = (iso: string | Date) => date(iso, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
export const change = (now: number, before: number) => (before ? `${now >= before ? '▲' : '▼'} ${Math.round((Math.abs(now - before) / before) * 100)} %` : null);
export const PLAN = { essentiel: 'Essentiel', pro: 'Pro', business: 'Business' } as const;
export const PAY_STATUS: Record<string, [string, string]> = { initiated: ['Initié', 'warn'], pending: ['En attente', 'warn'], succeeded: ['Réussi', 'ok'], failed: ['Échoué', 'err'], cancelled: ['Annulé', 'err'] };
export const TONE: Record<string, string> = { trial: 'warn', active: 'ok', grace: 'warn', blocked: 'err', suspended: 'err' };
