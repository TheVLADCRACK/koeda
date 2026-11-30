import { describe, expect, it } from 'vitest';
import { partOf } from './ops';

describe('maintenance par partie (C-21)', () => {
  it('rattache chaque écriture de l’API à la bonne partie', () => {
    expect(partOf('/api/billing/pay')).toBe('payments');
    expect(partOf('/api/p/orders')).toBe('partner');
    expect(partOf('/api/driver/actions')).toBe('driver');
    expect(partOf('/api/orders')).toBe('backoffice');
    expect(partOf('/api/billing/plan')).toBe('backoffice');
  });
});
