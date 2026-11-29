import { describe, expect, it } from 'vitest';
import { archiveCutoff, hourTone, isHighFailure, isUrgent, localMinutes, partnerRates, transition, waitDuration, waitTone } from './pipeline.ts';

describe('transition', () => {
  it('suit le schéma des statuts', () => {
    expect(transition('launch', 'pending', { hasDriver: true })).toBe('in_progress');
    expect(transition('launch', 'pending', { hasDriver: false })).toBeNull();
    expect(transition('launch', 'in_progress', { hasDriver: true })).toBeNull();
    expect(transition('assign', 'in_progress', { hasDriver: true })).toBe('in_progress');
    expect(transition('assign', 'delivered', { hasDriver: true })).toBeNull();
    expect(transition('deliver', 'pending', { hasDriver: true })).toBeNull();
    expect(transition('fail', 'in_progress', { hasDriver: true })).toBe('failed');
    expect(transition('cancel', 'pending', { hasDriver: false })).toBe('cancelled');
    expect(transition('cancel', 'delivered', { hasDriver: true })).toBeNull();
  });
  it('ne corrige qu’entre statuts terminés', () => {
    expect(transition('correct', 'cancelled', { hasDriver: true, to: 'delivered' })).toBe('delivered');
    expect(transition('correct', 'delivered', { hasDriver: true, to: 'delivered' })).toBeNull();
    expect(transition('correct', 'delivered', { hasDriver: true, to: 'pending' })).toBeNull();
    expect(transition('correct', 'in_progress', { hasDriver: true, to: 'failed' })).toBeNull();
  });
});

describe('minuteurs', () => {
  it('affiche minutes, heures puis jours', () => {
    expect(waitDuration(42 * 60_000)).toEqual({ n: 42, unit: 'min' });
    expect(waitDuration(3 * 3_600_000 + 59 * 60_000)).toEqual({ n: 3, unit: 'h' });
    expect(waitDuration(50 * 3_600_000)).toEqual({ n: 2, unit: 'd' });
    expect(waitDuration(-5000)).toEqual({ n: 0, unit: 'min' });
  });
  it('passe à l’orange après 30 min', () => {
    expect(waitTone(29 * 60_000)).toBe('muted');
    expect(waitTone(30 * 60_000)).toBe('orange');
  });
  it('colore l’heure de livraison', () => {
    expect(hourTone(15, 13 * 60 + 30)).toBe('neutral');
    expect(hourTone(15, 14 * 60)).toBe('orange');
    expect(hourTone(15, 15 * 60)).toBe('red');
    expect(hourTone(null, 20 * 60)).toBe('neutral');
  });
  it('remonte les urgences dans le bandeau rouge', () => {
    expect(isUrgent({ deliveryHour: 15, waitedMs: 0 }, 14 * 60 + 10)).toBe(true);
    expect(isUrgent({ deliveryHour: null, waitedMs: 25 * 3_600_000 }, 600)).toBe(true);
    expect(isUrgent({ deliveryHour: 17, waitedMs: 3_600_000 }, 600)).toBe(false);
  });
});

describe('archivage de 5 h', () => {
  it('prend le 5 h du jour, ou de la veille avant 5 h (Douala, UTC+1)', () => {
    expect(archiveCutoff(new Date('2026-11-21T10:00:00Z'), 'Africa/Douala').toISOString()).toBe('2026-11-21T04:00:00.000Z');
    expect(archiveCutoff(new Date('2026-11-21T02:30:00Z'), 'Africa/Douala').toISOString()).toBe('2026-11-20T04:00:00.000Z');
    expect(archiveCutoff(new Date('2026-11-21T05:00:00Z'), 'Africa/Dakar').toISOString()).toBe('2026-11-21T05:00:00.000Z');
    expect(archiveCutoff(new Date('2026-03-01T03:00:00Z'), 'Africa/Nairobi').toISOString()).toBe('2026-03-01T02:00:00.000Z');
  });
  it('donne les minutes locales', () => {
    expect(localMinutes(new Date('2026-11-21T13:05:00Z'), 'Africa/Douala')).toBe(14 * 60 + 5);
  });
});

describe('indicateurs partenaire', () => {
  it('calcule taux de livraison et d’échec', () => {
    expect(partnerRates({ delivered: 94, failed: 3, cancelledAfterLaunch: 3, launched: 100 })).toEqual({ deliveryRate: 0.94, failureRate: 0.03 });
    expect(partnerRates({ delivered: 0, failed: 0, cancelledAfterLaunch: 0, launched: 0 })).toEqual({ deliveryRate: null, failureRate: null });
  });
  it('signale un taux d’échec élevé seulement avec assez de commandes', () => {
    expect(isHighFailure(0.09, 100)).toBe(true);
    expect(isHighFailure(0.08, 100)).toBe(false);
    expect(isHighFailure(0.5, 4)).toBe(false);
    expect(isHighFailure(null, 0)).toBe(false);
  });
});
