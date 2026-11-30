import { formatMoney } from '@koeda/core';

// Maquettes console : franc CFA affiché « F » (XAF et XOF additionnés sous « FCFA » dans les totaux).
export const fcfa = (n: number, currency = 'XAF') => (currency === 'XAF' || currency === 'XOF' ? `${new Intl.NumberFormat('fr').format(n)} F` : formatMoney(n, currency, 2, 'fr'));
export const date = (iso: string | Date, o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) => new Intl.DateTimeFormat('fr', { timeZone: 'Africa/Douala', ...o }).format(new Date(iso));
export const dateTime = (iso: string | Date) => date(iso, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
export const change = (now: number, before: number) => (before ? `${now >= before ? '▲' : '▼'} ${Math.round((Math.abs(now - before) / before) * 100)} %` : null);
export const PLAN = { essentiel: 'Essentiel', pro: 'Pro', business: 'Business' } as const;
export const PAY_STATUS: Record<string, [string, string]> = { initiated: ['Initié', 'warn'], pending: ['En attente', 'warn'], succeeded: ['Réussi', 'ok'], failed: ['Échoué', 'err'], cancelled: ['Annulé', 'err'] };
export const TONE: Record<string, string> = { trial: 'warn', active: 'ok', grace: 'warn', blocked: 'err', suspended: 'err' };
/** Monogramme d'agence des maquettes (MTJ, R2, AGD) : initiales des mots, 3 au plus. */
export const monogram = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 3).map((w) => w[0]!.toUpperCase()).join('');
/** Paramètres SQL d'une erreur (jetons, clés, navigateur) : jamais affichés, même s'ils ont été enregistrés avant le masquage. */
export const maskParams = (s: string) => s.replace(/\bparams: [\s\S]*?(?=\n\s+at |$)/g, 'params: [masqués]');
