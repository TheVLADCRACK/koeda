// Règles du pipeline (CDC § 8.3.3 à 8.3.6) : transitions de statut, minuteurs, bandeau rouge, archivage de 5 h.
import type { Permission } from './permissions.ts';

export type OrderStatus = 'pending' | 'in_progress' | 'delivered' | 'failed' | 'cancelled';
export type ClosedStatus = 'delivered' | 'failed' | 'cancelled';
export const CLOSED_STATUSES: readonly ClosedStatus[] = ['delivered', 'failed', 'cancelled'];
export const isClosed = (s: string): s is ClosedStatus => (CLOSED_STATUSES as readonly string[]).includes(s);

export type OrderAction = 'assign' | 'launch' | 'deliver' | 'fail' | 'cancel' | 'correct';
export const ACTION_PERMISSION: Record<OrderAction, Permission> = {
  assign: 'orders.assign',
  launch: 'orders.launch',
  deliver: 'orders.close',
  fail: 'orders.close',
  cancel: 'orders.cancel',
  correct: 'orders.correct',
};

/**
 * Statut d'arrivée d'une action, ou null si elle est interdite depuis ce statut.
 * Une commande n'est jamais supprimée ; « Corriger » ne passe qu'entre statuts terminés.
 */
export function transition(action: OrderAction, from: string, opts: { hasDriver: boolean; to?: string }): OrderStatus | null {
  switch (action) {
    case 'assign':
      return from === 'pending' || from === 'in_progress' ? from : null;
    case 'launch':
      return from === 'pending' && opts.hasDriver ? 'in_progress' : null;
    case 'deliver':
      return from === 'in_progress' ? 'delivered' : null;
    case 'fail':
      return from === 'in_progress' ? 'failed' : null;
    case 'cancel':
      return from === 'pending' || from === 'in_progress' ? 'cancelled' : null;
    case 'correct':
      return isClosed(from) && opts.to && isClosed(opts.to) && opts.to !== from ? opts.to : null;
  }
}

/** Minuteur d'attente : « 42 min », « 3 h », « 2 j » (arrondi vers le bas). */
export function waitDuration(ms: number): { n: number; unit: 'min' | 'h' | 'd' } {
  const min = Math.max(0, Math.floor(ms / 60_000));
  if (min < 60) return { n: min, unit: 'min' };
  if (min < 24 * 60) return { n: Math.floor(min / 60), unit: 'h' };
  return { n: Math.floor(min / (24 * 60)), unit: 'd' };
}

/** Seuil d'alerte du minuteur (fixe en V1, décision du 21/11). */
export const WAIT_ALERT_MINUTES = 30;
export const waitTone = (ms: number) => (ms >= WAIT_ALERT_MINUTES * 60_000 ? 'orange' : 'muted');

/** Heure de livraison : neutre, orange à 60 min, rouge quand l'heure est atteinte. `nowMinutes` = minutes locales depuis minuit. */
export function hourTone(deliveryHour: number | null, nowMinutes: number): 'neutral' | 'orange' | 'red' {
  if (deliveryHour === null) return 'neutral';
  const left = deliveryHour * 60 - nowMinutes;
  return left <= 0 ? 'red' : left <= 60 ? 'orange' : 'neutral';
}

/** Bandeau rouge d'« En attente » : heure dépassée ou à moins de 60 min, ou attente de plus de 24 h. */
export function isUrgent(order: { deliveryHour: number | null; waitedMs: number }, nowMinutes: number): boolean {
  return hourTone(order.deliveryHour, nowMinutes) !== 'neutral' || order.waitedMs > 24 * 3_600_000;
}

/** Date et heure locales d'un instant dans le fuseau de l'agence. */
function wallClock(date: Date, timeZone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
      .formatToParts(date)
      .map((p) => [p.type, Number(p.value)]),
  ) as Record<string, number>;
  return { y: parts.year!, m: parts.month!, d: parts.day!, h: parts.hour!, min: parts.minute! };
}

/** Minutes locales depuis minuit (0–1439). */
export function localMinutes(date: Date, timeZone: string): number {
  const w = wallClock(date, timeZone);
  return w.h * 60 + w.min;
}

/**
 * Début de « Terminées aujourd'hui » : le dernier 5 h du matin, heure de l'agence (CDC § 8.13).
 * L'archivage est un filtre, pas une tâche serveur.
 */
export function archiveCutoff(now: Date, timeZone: string, hour = 5): Date {
  const w = wallClock(now, timeZone);
  const offset = Date.UTC(w.y, w.m - 1, w.d, w.h, w.min) - Math.floor(now.getTime() / 60_000) * 60_000;
  const dayShift = w.h < hour ? -1 : 0;
  return new Date(Date.UTC(w.y, w.m - 1, w.d + dayShift, hour) - offset);
}

/** Indicateurs d'un partenaire (CDC § 8.2.2) ; null quand il n'y a rien à mesurer. */
export function partnerRates(s: { delivered: number; failed: number; cancelledAfterLaunch: number; launched: number }) {
  const closed = s.delivered + s.failed + s.cancelledAfterLaunch;
  return {
    deliveryRate: closed ? s.delivered / closed : null,
    failureRate: s.launched ? s.failed / s.launched : null,
  };
}

/** Taux d'échec à signaler : au-delà de 8 %, avec au moins 10 commandes lancées pour que le taux veuille dire quelque chose. */
export const isHighFailure = (failureRate: number | null, launched: number) => failureRate !== null && launched >= 10 && failureRate > 0.08;
